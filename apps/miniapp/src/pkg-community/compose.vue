<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { sessionUser } from '../api/client'
import { communityApi, communityError, DIRECTORY_PAGE_SIZE, type Board, type Topic } from '../api/community'
import { trustApi } from '../api/trust'
import Status from './Status.vue'
import { routeId } from './text'
import { uploadImage } from './uploadImage'
import { useList } from './useList'
import { usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const MAX_TOPICS = 3
const BODY_MAX = 20000
const board = shallowRef<Board>()
const topics = shallowRef<Topic[]>([])
const title = ref('')
const body = ref('')
const imageUrls = shallowRef<string[]>([])
const canUpload = ref(false)
const oneImage = ref(true)
const imageBusy = ref(false)
const imageInfo = ref('')
const imageError = ref('')
const error = ref('')
const contextError = ref('')
const opening = ref(false)
const busy = ref(false)
const result = ref('')
const picker = ref<'boards' | 'topics' | ''>('')
const boards = useList(communityApi.boards, DIRECTORY_PAGE_SIZE, '圈子目录加载失败，请重试。')
const topicList = useList(communityApi.topics, DIRECTORY_PAGE_SIZE, '话题列表加载失败，请重试。')
const availableBoards = computed(() => boards.items.value.filter(canPublishIn))
const fullBody = computed(() => [body.value.trim(), ...imageUrls.value.map(url => `![图片](${url})`)].filter(Boolean).join('\n\n'))
const invalid = computed(() => {
  if (!board.value) return '请选择发帖圈子。'
  if (!fullBody.value) return '请填写正文或添加图片。'
  if (fullBody.value.length > BODY_MAX) return '正文与图片标记合计不能超过 20,000 字。'
  return ''
})
let boardId = ''
let topicId = ''

function canPublishIn(option: Board) {
  return option.type !== 'CLUB' && option.defaultCategory !== 'ACTIVITY'
}

async function loadContext() {
  const owner = sessionUser.value?.id
  if (!owner) return
  opening.value = true
  contextError.value = ''
  const failures: string[] = []
  await Promise.all([
    boardId && communityApi.board(boardId).then(option => {
      if (sessionUser.value?.id !== owner) return
      if (!canPublishIn(option)) failures.push('社团圈子请在社团频道发帖，请另选圈子。')
      else board.value = option
    }).catch(e => failures.push(communityError(e, '无法预选圈子，请从目录选择。'))),
    topicId && communityApi.topic(topicId).then(option => {
      if (sessionUser.value?.id === owner) topics.value = [option]
    }).catch(e => failures.push(communityError(e, '无法预选话题，请从列表选择。'))),
  ])
  if (sessionUser.value?.id === owner) {
    contextError.value = failures.join(' ')
    opening.value = false
  }
}

async function loadImageCapability() {
  const owner = sessionUser.value?.id
  if (!owner) return
  imageError.value = ''
  try {
    const capability = await communityApi.imageCapability()
    if (sessionUser.value?.id !== owner) return
    canUpload.value = capability.canUploadImage
    imageInfo.value = capability.canUploadImage ? '支持 JPG、PNG、GIF、WebP，每张最多 8 MB。' : capability.reason || '当前账号暂未获得图片发布资格。'
    if (capability.canUploadImage) {
      const level = await trustApi.level()
      if (sessionUser.value?.id === owner) oneImage.value = level.trustLevel < 2
    }
  } catch (e) {
    if (sessionUser.value?.id === owner) imageError.value = communityError(e, '读取图片发布资格失败。')
  }
}

function togglePicker(value: 'boards' | 'topics') {
  picker.value = picker.value === value ? '' : value
  const list = value === 'boards' ? boards : topicList
  if (picker.value && !list.items.value.length && !list.loading.value) void list.reload()
}

function selectTopic(topic: Topic) {
  if (topics.value.some(item => item.id === topic.id)) {
    topics.value = topics.value.filter(item => item.id !== topic.id)
  } else if (topics.value.length < MAX_TOPICS) topics.value = [...topics.value, topic]
}

function chooseImage() {
  const owner = sessionUser.value?.id
  if (!owner || !canUpload.value || imageBusy.value || busy.value || (oneImage.value && imageUrls.value.length)) return
  imageBusy.value = true
  imageError.value = ''
  uni.chooseImage({
    count: 1,
    success: async ({ tempFilePaths, tempFiles }) => {
      try {
        const file = Array.isArray(tempFiles) ? tempFiles[0] : tempFiles
        const url = await uploadImage(tempFilePaths[0], file.size, owner)
        if (sessionUser.value?.id === owner) imageUrls.value = [...imageUrls.value, url]
      } catch (e) {
        if (sessionUser.value?.id === owner) imageError.value = communityError(e, '图片上传失败，请重试。')
      } finally {
        if (sessionUser.value?.id === owner) imageBusy.value = false
      }
    },
    fail: ({ errMsg }) => {
      if (sessionUser.value?.id !== owner) return
      if (!errMsg.includes('cancel')) imageError.value = '无法选择图片，请检查相册权限后重试。'
      imageBusy.value = false
    },
  })
}

async function publish() {
  const owner = sessionUser.value?.id
  if (!owner || !board.value || invalid.value || busy.value || imageBusy.value || opening.value || result.value) return
  busy.value = true
  error.value = ''
  try {
    const post = await communityApi.publish({
      boardId: board.value.id, topics: topics.value.map(topic => topic.id), title: title.value.trim() || undefined, body: fullBody.value,
    })
    if (sessionUser.value?.id !== owner) return
    result.value = post.visible === false ? post.hint || '帖子已提交，正在等待审核。' : '帖子已发布。'
    if (post.visible !== false) uni.redirectTo({ url: '/pkg-community/post?id=' + encodeURIComponent(post.id) })
  } catch (e) {
    if (sessionUser.value?.id === owner) error.value = communityError(e, '帖子发布失败，请重试。')
  } finally {
    if (sessionUser.value?.id === owner) busy.value = false
  }
}

function initialize() {
  void loadContext()
  void loadImageCapability()
}

watch(() => sessionUser.value?.id, () => {
  board.value = undefined
  topics.value = []
  title.value = ''
  body.value = ''
  imageUrls.value = []
  canUpload.value = false
  oneImage.value = true
  imageBusy.value = false
  imageInfo.value = ''
  imageError.value = ''
  error.value = ''
  contextError.value = ''
  opening.value = false
  busy.value = false
  result.value = ''
  picker.value = ''
  initialize()
})

onLoad(query => {
  boardId = routeId(query?.board)
  topicId = routeId(query?.topic)
  initialize()
})
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <navigator v-if="!sessionUser" class="community-link" url="/pages/me/index" open-type="switchTab">登录后发布帖子</navigator>
    <template v-else-if="result">
      <view class="community-notice" role="status">{{ result }}</view>
      <navigator class="community-link" url="/pkg-community/index" open-type="redirect">返回社区</navigator>
    </template>
    <view v-else class="community-form compose-form forum-card">
      <Status v-if="opening || contextError" :loading="opening" :error="contextError" @next="loadContext" />
      <view>
        <text>圈子（必选）</text>
        <button class="community-field compose-select" :disabled="opening || busy" @click="togglePicker('boards')">
          {{ board?.name || '选择发帖圈子' }}<text class="muted" aria-hidden="true">›</text>
        </button>
        <view v-if="picker === 'boards'" class="system-group compose-choices">
          <button v-for="option in availableBoards" :key="option.id" class="system-row" :disabled="busy" @click="board = option; picker = ''">{{ option.name }}</button>
          <Status :loading="boards.loading.value" :error="boards.error.value" :more="boards.more.value"
            :empty="!availableBoards.length && !boards.more.value ? '暂无可发帖的圈子。' : ''" @next="boards.next" />
        </view>
      </view>
      <view>
        <view class="community-detail"><text>话题（选填）</text><text class="community-caption">{{ topics.length }} / {{ MAX_TOPICS }}</text></view>
        <view v-if="topics.length" class="community-actions">
          <button v-for="topic in topics" :key="topic.id" class="community-link" :disabled="busy" :aria-label="'移除话题 ' + topic.name" @click="selectTopic(topic)">#{{ topic.name }} ×</button>
        </view>
        <button class="community-field compose-select" :disabled="opening || busy" @click="togglePicker('topics')">
          {{ picker === 'topics' ? '完成选择' : '选择话题' }}<text class="muted" aria-hidden="true">›</text>
        </button>
        <view v-if="picker === 'topics'" class="system-group compose-choices">
          <button v-for="topic in topicList.items.value" :key="topic.id" class="system-row"
            :disabled="busy || (topics.length >= MAX_TOPICS && !topics.some(item => item.id === topic.id))" @click="selectTopic(topic)">
            #{{ topic.name }} <text v-if="topics.some(item => item.id === topic.id)" class="community-tag">已选</text>
          </button>
          <Status :loading="topicList.loading.value" :error="topicList.error.value" :more="topicList.more.value"
            :empty="topicList.items.value.length ? '' : '暂无可选话题。'" @next="topicList.next" />
        </view>
      </view>
      <label>
        <text>标题（选填）</text>
        <input v-model="title" class="community-field" :maxlength="100" :disabled="busy" placeholder="为帖子取个标题" placeholder-style="color: var(--tl-placeholder)" />
      </label>
      <label>
        <view class="community-detail"><text>正文</text><text class="community-caption">{{ body.length }} / {{ BODY_MAX }}</text></view>
        <textarea v-model="body" class="community-field community-textarea compose-body" :maxlength="BODY_MAX" :disabled="busy"
          placeholder="写下你想分享的内容" placeholder-style="color: var(--tl-placeholder)" />
      </label>
      <view v-if="canUpload || imageInfo || imageError">
        <text class="community-caption">{{ imageInfo }}{{ canUpload && oneImage ? ' 当前每帖可发一张。' : '' }}</text>
        <view v-if="imageUrls.length" class="community-actions">
          <view v-for="(url, index) in imageUrls" :key="index" class="compose-photo">
            <image :src="url" mode="aspectFill" class="compose-thumbnail" aria-label="已添加的图片" />
            <button class="community-link" :disabled="busy || imageBusy" @click="imageUrls = imageUrls.filter((_, i) => i !== index)">移除图片</button>
          </view>
        </view>
        <button v-if="canUpload && (!oneImage || !imageUrls.length)" class="community-link" :disabled="busy || imageBusy" @click="chooseImage">{{ imageBusy ? '正在上传…' : '添加图片' }}</button>
        <text v-if="imageError" class="community-caption error" role="alert">{{ imageError }}</text>
        <button v-if="imageError && !canUpload" class="community-link" @click="loadImageCapability">重试读取图片资格</button>
      </view>
      <text v-if="error" class="error" role="alert">{{ error }}</text>
      <view>
        <button class="action action-primary" :disabled="busy || imageBusy || opening || !!invalid" @click="publish">{{ busy ? '正在发布…' : '发布帖子' }}</button>
        <text v-if="invalid" class="community-caption">{{ invalid }}</text>
      </view>
    </view>
  </view>
</template>

<style>
@import './community.css';

.compose-form .community-field { margin-top: var(--tl-space-2); }
.compose-body { height: 156px; }
.compose-select { display: flex; justify-content: space-between; align-items: center; line-height: 1.5; text-align: left; }
.compose-select::after { border: 0; }
.compose-choices { margin-top: var(--tl-space-2); }
.compose-choices .system-row[disabled] { background: var(--tl-control); color: var(--tl-muted); }
.compose-photo { margin-top: var(--tl-space-2); }
.compose-thumbnail { display: block; width: 80px; height: 80px; border-radius: var(--tl-radius-button); }
.compose-photo .community-link { padding-left: 0; }
</style>
