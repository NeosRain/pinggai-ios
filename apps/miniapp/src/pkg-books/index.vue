<script setup lang="ts">
import { onLoad, onShow, onReachBottom } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { BOOK_CONDITIONS, bookError, booksApi, type BookCondition, type BookListing } from '../api/books'
import { sessionUser } from '../api/client'
import BookCard from './BookCard.vue'
import BookStatus from './BookStatus.vue'
import { bookRouteParam } from './rules'

const course = ref('')
const search = ref('')
const query = ref('')
const condition = ref<BookCondition>()
const sort = ref<'new' | 'price'>('new')
const myCourses = ref(false)
const conditions = Object.entries(BOOK_CONDITIONS) as [BookCondition, string][]
const conditionLabels = ['全部成色', ...conditions.map(([, label]) => label)]
const sorts = ['最新上架', '价格从低到高']
const items = ref<BookListing[]>([])
const cursor = ref<string | null>(null)
const loading = ref(false)
const error = ref('')
const wantedLabel = computed(() => query.value ? '求购这本书' : course.value ? '求购这门课的书' : '去求购')
const wantedUrl = computed(() => `/pkg-books/mine?tab=wanted&keyword=${encodeURIComponent((query.value || course.value).slice(0, 100))}`)
let requestId = 0

async function load(append = false) {
  const owner = sessionUser.value?.id
  const next = append ? cursor.value : null
  if (!owner || (append && (loading.value || !next))) return
  const request = ++requestId
  if (!append) {
    items.value = []
    cursor.value = null
  }
  loading.value = true
  error.value = ''
  try {
    const page = await booksApi.list({
      q: query.value || undefined, course: course.value || undefined, condition: condition.value,
      sort: sort.value, includeReserved: '1', cursor: next ?? undefined,
    }, myCourses.value)
    if (request !== requestId) return
    items.value = append ? [...items.value, ...page.items] : page.items
    cursor.value = page.nextCursor
  } catch (e) {
    if (request === requestId) error.value = bookError(e, '二手书列表加载失败，请重试')
  } finally {
    if (request === requestId) loading.value = false
  }
}

function submitSearch() {
  query.value = search.value.trim()
  void load()
}

function chooseCondition(event: { detail: { value: string | number } }) {
  condition.value = conditions[Number(event.detail.value) - 1]?.[0]
  void load()
}

function chooseSort(event: { detail: { value: string | number } }) {
  sort.value = Number(event.detail.value) === 0 ? 'new' : 'price'
  void load()
}

function useScope(forMine: boolean) {
  myCourses.value = forMine
  void load()
}

watch(() => sessionUser.value?.id, () => {
  requestId++
  items.value = []
  cursor.value = null
  loading.value = false
  error.value = ''
}, { flush: 'sync' })

onLoad(params => { course.value = bookRouteParam(params?.course) })
onShow(() => { void load() })
onReachBottom(() => { if (!error.value) void load(true) })
</script>

<template>
  <view class="page-content books-page">
    <navigator v-if="!sessionUser" class="action action-primary" open-type="switchTab" url="/pages/me/index">登录后浏览二手书</navigator>
    <template v-else>
      <view class="books-actions">
        <navigator class="action action-primary" :url="'/pkg-books/publish?course=' + encodeURIComponent(course)">发布二手书</navigator>
        <navigator class="action" url="/pkg-books/mine">我的二手书</navigator>
      </view>
      <view v-if="course" class="books-actions">
        <text class="books-title books-grow">{{ course }}</text>
        <button class="action" @click="course = ''; load()">清除课程筛选</button>
      </view>
      <view class="books-actions">
        <input v-model="search" class="books-field books-grow" :maxlength="200" placeholder="书名、作者、出版社或 ISBN"
          placeholder-style="color: var(--tl-placeholder)" confirm-type="search" @confirm="submitSearch" />
        <button class="action" @click="submitSearch">搜索</button>
      </view>
      <view class="books-actions">
        <button class="action" :class="{ 'books-active': myCourses }" :aria-pressed="myCourses" @click="useScope(true)">我的课程</button>
        <button class="action" :class="{ 'books-active': !myCourses }" :aria-pressed="!myCourses" @click="useScope(false)">全部</button>
        <picker :range="conditionLabels" :value="condition ? conditions.findIndex(([key]) => key === condition) + 1 : 0" @change="chooseCondition">
          <view class="action">{{ condition ? BOOK_CONDITIONS[condition] : conditionLabels[0] }} ▾</view>
        </picker>
        <picker :range="sorts" :value="sort === 'new' ? 0 : 1" @change="chooseSort">
          <view class="action">{{ sorts[sort === 'new' ? 0 : 1] }} ▾</view>
        </picker>
      </view>
      <view class="system-group">
        <BookCard v-for="item in items" :key="item.id" :listing="item" />
        <BookStatus :loading="loading" :error="error" :more="!!cursor"
          :empty="items.length ? '' : (query || course ? '暂时没有符合条件的二手书' : '这里暂时没有二手书')"
          @next="load(!!cursor)" />
        <navigator v-if="!loading && !error && !items.length" class="action" :url="wantedUrl">{{ wantedLabel }}</navigator>
      </view>
    </template>
  </view>
</template>

<style>
@import './books.css';
</style>
