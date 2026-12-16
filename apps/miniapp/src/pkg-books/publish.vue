<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { BOOK_CONDITIONS, bookError, booksApi, type BookCondition, type BookMetadata, type BookPhoto } from '../api/books'
import { ApiError, sessionUser } from '../api/client'
import { syncApi } from '../api/profile'
import { bookDetailUrl, bookRouteParam, normalizeBookIsbn, parseBookCents, scannedBookIsbn } from './rules'
import { uploadBookPhoto } from './uploadPhoto'
import { useBookAction } from './useBookAction'

const conditions = Object.keys(BOOK_CONDITIONS) as BookCondition[]
const conditionLabels = conditions.map(condition => BOOK_CONDITIONS[condition])
const conditionIndex = ref(2)
const isbn = ref('')
const title = ref('')
const author = ref('')
const publisher = ref('')
const edition = ref('')
const price = ref('')
const hasNotes = ref(false)
const spot = ref('')
const note = ref('')
const contact = ref('')
const selectedCourses = ref<string[]>([])
const availableCourses = ref<string[]>([])
const coursePicker = ref(false)
const courseLoading = ref(false)
const courseError = ref('')
const photos = ref<BookPhoto[]>([])
const photoBusy = ref(false)
const photoError = ref('')
const lookup = ref<BookMetadata>()
const looking = ref(false)
const scanning = ref(false)
const lookupNote = ref('')
const savedId = ref('')
const { busy, error, run } = useBookAction()
let lookupGeneration = 0
let ownerGeneration = 0

const normalized = computed(() => normalizeBookIsbn(isbn.value))
const cents = computed(() => parseBookCents(price.value))
const valid = computed(() => {
  if (!normalized.value) return '请填写有效的 ISBN。'
  if (!lookup.value && !title.value.trim()) return '请填写书名。'
  if (cents.value === null) return '请填写 0 至 1000 元的价格，最多两位小数。'
  if (!contact.value.trim()) return '请填写联系方式。'
  return ''
})

watch(normalized, () => {
  lookupGeneration++
  lookup.value = undefined
  lookupNote.value = ''
  looking.value = false
}, { flush: 'sync' })

async function findBook() {
  const value = normalized.value
  if (looking.value) return
  if (!value) { lookupNote.value = 'ISBN 格式或校验位不正确。'; return }
  const request = ++lookupGeneration
  lookupNote.value = ''
  looking.value = true
  try {
    const book = await booksApi.isbn(value)
    if (request === lookupGeneration) lookup.value = book
  } catch (e) {
    if (request === lookupGeneration) lookupNote.value = e instanceof ApiError && e.status === 404
      ? '未查到书目，请手动填写。' : bookError(e, '查书目失败，可以重试或手动填写。')
  } finally {
    if (request === lookupGeneration) looking.value = false
  }
}

function scan() {
  if (scanning.value) return
  const generation = ownerGeneration
  scanning.value = true
  lookupNote.value = ''
  uni.scanCode({
    scanType: ['barCode'],
    success: ({ scanType, result }) => {
      if (generation !== ownerGeneration) return
      const value = scannedBookIsbn(scanType, result)
      if (!value) {
        lookupNote.value = '请扫描书籍的 EAN-13 ISBN 条码，或手动输入。'
        return
      }
      isbn.value = value
      void findBook()
    },
    fail: ({ errMsg }) => {
      if (generation === ownerGeneration && !errMsg.includes('cancel')) lookupNote.value = '扫码失败，请检查相机权限或手动输入。'
    },
    complete: () => { if (generation === ownerGeneration) scanning.value = false },
  })
}

async function toggleCoursePicker() {
  coursePicker.value = !coursePicker.value
  if (!coursePicker.value || availableCourses.value.length || courseLoading.value) return
  const generation = ownerGeneration
  courseLoading.value = true
  courseError.value = ''
  try {
    const { payload } = await syncApi.profile()
    if (generation === ownerGeneration) availableCourses.value = [...new Set(
      (payload?.courses ?? []).map(course => course.name.trim()).filter(name => name && name.length <= 100),
    )]
  } catch (e) {
    if (generation === ownerGeneration) courseError.value = bookError(e, '课表加载失败，请重试。')
  } finally {
    if (generation === ownerGeneration) courseLoading.value = false
  }
}

function toggleCourse(name: string) {
  if (selectedCourses.value.includes(name)) selectedCourses.value = selectedCourses.value.filter(item => item !== name)
  else if (selectedCourses.value.length < 3) selectedCourses.value = [...selectedCourses.value, name]
}

async function addPhoto() {
  const owner = sessionUser.value?.id
  if (!owner || photoBusy.value || busy.value || photos.value.length >= 6) return
  photoBusy.value = true
  photoError.value = ''
  const generation = ownerGeneration
  try {
    const capability = await booksApi.imageCapability()
    if (generation !== ownerGeneration) return
    if (!capability.canUploadImage) {
      photoError.value = capability.reason ?? '当前账号暂未获得图片发布资格。'
      return
    }
    const selection = await new Promise<UniApp.ChooseImageSuccessCallbackResult | null>((resolve, reject) => {
      uni.chooseImage({
        count: 1,
        success: resolve,
        fail: ({ errMsg }) => errMsg.includes('cancel') ? resolve(null)
          : reject(new ApiError('无法选择照片，请检查相册权限。', 0)),
      })
    })
    if (!selection || generation !== ownerGeneration) return
    const file = Array.isArray(selection.tempFiles) ? selection.tempFiles[0] : selection.tempFiles
    const photo = await uploadBookPhoto(selection.tempFilePaths[0], file.size, owner)
    if (generation === ownerGeneration) photos.value = [...photos.value, photo]
  } catch (e) {
    if (generation === ownerGeneration) photoError.value = bookError(e, '照片上传失败，可以重试或直接发布。')
  } finally {
    if (generation === ownerGeneration) photoBusy.value = false
  }
}

function publish() {
  const bookIsbn = normalized.value
  const bookPrice = cents.value
  if (!bookIsbn || bookPrice === null || valid.value || looking.value || scanning.value || photoBusy.value || savedId.value) return
  const metadata = lookup.value
  void run(() => booksApi.create({
    isbn: bookIsbn,
    ...(metadata ? {} : {
      title: title.value.trim(), author: author.value.trim() || undefined,
      publisher: publisher.value.trim() || undefined, edition: edition.value.trim() || undefined,
    }),
    price: bookPrice, condition: conditions[conditionIndex.value], hasNotes: hasNotes.value,
    photos: photos.value.map(photo => photo.id), courseNames: selectedCourses.value,
    contact: contact.value.trim(), spot: spot.value.trim() || undefined, note: note.value.trim() || undefined,
  }), '书籍发布失败，请重试。', ({ id }) => {
    savedId.value = id
    uni.redirectTo({
      url: bookDetailUrl(id),
      fail: () => { error.value = '书籍已发布，暂时无法打开详情。' },
    })
  })
}

function chooseCondition(event: { detail: { value: string | number } }) {
  conditionIndex.value = Number(event.detail.value)
}

watch(() => sessionUser.value?.id, () => {
  ownerGeneration++
  lookupGeneration++
  isbn.value = title.value = author.value = publisher.value = edition.value = ''
  price.value = spot.value = note.value = contact.value = ''
  conditionIndex.value = 2
  hasNotes.value = false
  lookup.value = undefined
  looking.value = scanning.value = false
  lookupNote.value = ''
  selectedCourses.value = availableCourses.value = []
  coursePicker.value = courseLoading.value = false
  courseError.value = ''
  photos.value = []
  photoBusy.value = false
  photoError.value = savedId.value = ''
}, { flush: 'sync' })

onLoad(query => {
  const course = bookRouteParam(query?.course).trim()
  if (course && course.length <= 100) selectedCourses.value = [course]
})
</script>

<template>
  <view class="page-content books-page">
    <navigator v-if="!sessionUser" class="action action-primary" url="/pages/me/index" open-type="switchTab">登录后发布二手书</navigator>
    <view v-else-if="savedId" class="books-section">
      <text role="status">书籍已发布。</text>
      <navigator class="action action-primary" :url="bookDetailUrl(savedId)" open-type="redirect">查看详情</navigator>
    </view>
    <template v-else>
      <view class="books-form">
        <label class="books-field-group">
          <text>ISBN（必填）</text>
          <input v-model="isbn" class="books-field" :maxlength="40" :disabled="busy || scanning"
            placeholder="输入 ISBN-10 或 ISBN-13" placeholder-style="color: var(--tl-placeholder)" @confirm="findBook" />
        </label>
        <view class="books-actions">
          <!-- #ifdef MP-WEIXIN -->
          <button class="action" :disabled="busy || scanning || looking" @click="scan">扫描 ISBN</button>
          <!-- #endif -->
          <button class="action" :disabled="busy || scanning || looking" @click="findBook">{{ looking ? '正在查书目…' : '查书目' }}</button>
        </view>
        <text v-if="lookupNote" class="books-caption" role="status">{{ lookupNote }}</text>
        <view v-if="lookup" class="books-section">
          <text class="books-title">{{ lookup.title }}</text>
          <text v-if="lookup.author || lookup.publisher || lookup.edition" class="books-caption">{{ [lookup.author, lookup.publisher, lookup.edition].filter(Boolean).join(' · ') }}</text>
        </view>
        <template v-else>
          <label class="books-field-group"><text>书名（必填）</text><input v-model="title" class="books-field" :maxlength="200" :disabled="busy" /></label>
          <label class="books-field-group"><text>作者（选填）</text><input v-model="author" class="books-field" :maxlength="120" :disabled="busy" /></label>
          <label class="books-field-group"><text>出版社（选填）</text><input v-model="publisher" class="books-field" :maxlength="120" :disabled="busy" /></label>
          <label class="books-field-group"><text>版次（选填）</text><input v-model="edition" class="books-field" :maxlength="60" :disabled="busy" /></label>
        </template>
      </view>

      <view class="books-section">
        <label class="books-field-group">
          <text>价格（元，必填）</text>
          <input v-model="price" class="books-field" type="digit" :maxlength="12" :disabled="busy" />
        </label>
        <picker :range="conditionLabels" :value="conditionIndex" :disabled="busy" @change="chooseCondition">
          <view class="action">成色 · {{ conditionLabels[conditionIndex] }} ▾</view>
        </picker>
        <button class="action books-notes-toggle" :class="{ 'books-active': hasNotes }" role="switch" aria-label="有笔记" :aria-checked="hasNotes" :disabled="busy"
          @click="hasNotes = !hasNotes">{{ hasNotes ? '有笔记' : '无笔记' }}</button>
        <label class="books-field-group"><text>卖家联系方式（必填，接受请求后买家可见）</text><input v-model="contact" class="books-field" :maxlength="60" :disabled="busy" /></label>
        <label class="books-field-group"><text>交接地点（选填）</text><input v-model="spot" class="books-field" :maxlength="40" :disabled="busy" /></label>
        <label class="books-field-group"><text>书况说明（选填）</text><textarea v-model="note" class="books-field books-area" :maxlength="500" :disabled="busy" /></label>
      </view>

      <view class="books-section">
        <text class="books-title">关联课程（选填，最多 3 门）</text>
        <view v-if="selectedCourses.length" class="books-actions">
          <button v-for="name in selectedCourses" :key="name" class="action books-active" :disabled="busy"
            :aria-label="'移除课程 ' + name" @click="toggleCourse(name)">{{ name }} ×</button>
        </view>
        <button class="action" :disabled="busy" @click="toggleCoursePicker">{{ coursePicker ? '完成选择' : '从我的课表选课' }}</button>
        <view v-if="coursePicker" class="system-group">
          <text v-if="courseLoading" class="books-caption" role="status">正在加载课表…</text>
          <text v-else-if="courseError" class="error" role="alert">{{ courseError }}</text>
          <text v-else-if="!availableCourses.length" class="books-caption">还没有同步课表。</text>
          <button v-for="name in availableCourses" :key="name" class="system-row"
            :disabled="busy || (selectedCourses.length >= 3 && !selectedCourses.includes(name))"
            :aria-pressed="selectedCourses.includes(name)" @click="toggleCourse(name)">
            {{ name }}<text v-if="selectedCourses.includes(name)" class="books-caption">已选</text>
          </button>
        </view>
      </view>

      <view class="books-section">
        <text class="books-title">实拍照片（选填，最多 6 张）</text>
        <view v-if="photos.length" class="books-actions">
          <view v-for="photo in photos" :key="photo.id">
            <image class="books-photo" :src="photo.publicUrl" mode="aspectFill" aria-label="已添加的书籍照片" />
            <button class="action" :disabled="busy || photoBusy" @click="photos = photos.filter(item => item.id !== photo.id)">移除</button>
          </view>
        </view>
        <button v-if="photos.length < 6" class="action" :disabled="busy || photoBusy" @click="addPhoto">{{ photoBusy ? '正在添加…' : '添加照片' }}</button>
        <text v-if="photoError" class="error" role="alert">{{ photoError }}</text>
      </view>

      <text v-if="valid" class="books-caption">{{ valid }}</text>
      <text v-if="error" class="error" role="alert">{{ error }}</text>
      <button class="action action-primary" :disabled="busy || looking || scanning || photoBusy || !!valid" @click="publish">
        {{ busy ? '正在发布…' : '发布二手书' }}
      </button>
    </template>
  </view>
</template>

<style>
@import './books.css';
</style>
