<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { computed, ref, watch } from 'vue'
import { LISTING_STATUS, REQUEST_STATUS, bookError, booksApi, type BookListing, type BookStats, type BookWanted, type BuyerRequest } from '../api/books'
import { sessionUser } from '../api/client'
import BookCard from './BookCard.vue'
import BookStatus from './BookStatus.vue'
import { bookRouteParam, normalizeBookIsbn } from './rules'
import { useBookAction } from './useBookAction'

const tabs = { listings: '发布的', requests: '想要的', wanted: '求购', reviews: '评价' } as const
type Tab = keyof typeof tabs
const tabKeys = Object.keys(tabs) as Tab[]
const tab = ref<Tab>('listings')
const listings = ref<BookListing[]>([])
const requests = ref<BuyerRequest[]>([])
const wanted = ref<BookWanted[]>([])
const stats = ref<BookStats>()
const loading = ref(false)
const loadError = ref('')
const showWantedForm = ref(false)
const isbn = ref('')
const keyword = ref('')
const { busy, error, run } = useBookAction()
let requestId = 0

const validIsbn = computed(() => normalizeBookIsbn(isbn.value))
const invalid = computed(() => (isbn.value.trim() && !validIsbn.value) ? 'ISBN 格式或校验位不正确。'
  : (!validIsbn.value && !keyword.value.trim()) ? '请填写 ISBN 或书名关键词。' : '')
const soldListings = computed(() => listings.value.filter(row => row.status === 'SOLD'))
const doneRequests = computed(() => requests.value.filter(row => row.status === 'DONE' && row.listing.status === 'SOLD'))

async function load() {
  const owner = sessionUser.value?.id
  if (!owner) return
  const selected = tab.value
  const request = ++requestId
  loading.value = true
  loadError.value = ''
  try {
    if (selected === 'listings') {
      const rows = await booksApi.myListings()
      if (request === requestId) listings.value = rows
    } else if (selected === 'requests') {
      const rows = await booksApi.myRequests()
      if (request === requestId) requests.value = rows
    } else if (selected === 'wanted') {
      const rows = await booksApi.wanted()
      if (request === requestId) wanted.value = rows
    } else {
      const tasks = [
        booksApi.stats(owner).then(result => { if (request === requestId) stats.value = result }),
        booksApi.myListings().then(rows => { if (request === requestId) listings.value = rows }),
        booksApi.myRequests().then(rows => { if (request === requestId) requests.value = rows }),
      ]
      const results = await Promise.allSettled(tasks)
      if (request === requestId) {
        const errors = results.flatMap(result => result.status === 'rejected' ? [bookError(result.reason, '部分评价信息加载失败')] : [])
        loadError.value = [...new Set(errors)].join('；')
      }
    }
  } catch (e) {
    if (request === requestId) loadError.value = bookError(e, '记录加载失败，请重试')
  } finally {
    if (request === requestId) loading.value = false
  }
}

function chooseTab(value: Tab) {
  if (value === tab.value) return
  tab.value = value
  error.value = ''
  void load()
}

function submitWanted() {
  if (invalid.value) return
  void run(() => booksApi.addWanted(validIsbn.value ?? undefined, keyword.value.trim() || undefined),
    '求购发布失败，请重试。', row => {
      wanted.value = [row, ...wanted.value]
      showWantedForm.value = false
      isbn.value = keyword.value = ''
    })
}

function deleteWanted(id: string) {
  void run(() => booksApi.deleteWanted(id), '删除求购失败，请重试。', () => {
    wanted.value = wanted.value.filter(row => row.id !== id)
  }, '删除后，这条求购将停止发送匹配通知。')
}

function canOpen(row: BuyerRequest) {
  return row.listing.status === 'ON_SALE' || row.listing.status === 'RESERVED'
    || (row.listing.status === 'SOLD' && row.status === 'DONE')
}

watch(() => sessionUser.value?.id, () => {
  requestId++
  listings.value = requests.value = wanted.value = []
  stats.value = undefined
  loading.value = false
  loadError.value = ''
  showWantedForm.value = false
  isbn.value = keyword.value = ''
}, { flush: 'sync' })
onLoad(params => {
  if (params?.tab !== 'wanted') return
  tab.value = 'wanted'
  keyword.value = bookRouteParam(params.keyword).slice(0, 100)
  showWantedForm.value = true
})
onShow(() => { void load() })
</script>

<template>
  <view class="page-content books-page">
    <navigator v-if="!sessionUser" class="action action-primary" open-type="switchTab" url="/pages/me/index">登录后查看我的二手书</navigator>
    <template v-else>
      <view class="books-actions">
        <button v-for="key in tabKeys" :key="key" class="action" :class="{ 'books-active': key === tab }"
          :aria-pressed="key === tab" :disabled="busy" @click="chooseTab(key)">{{ tabs[key] }}</button>
      </view>

      <view v-if="tab === 'listings'" class="system-group">
        <BookCard v-for="item in listings" :key="item.id" :listing="item" />
        <BookStatus :loading="loading" :error="loadError" :empty="listings.length ? '' : '还没有发布过二手书。'" @next="load" />
      </view>
      <view v-else-if="tab === 'requests'" class="system-group">
        <template v-for="row in requests" :key="row.id">
          <BookCard v-if="row.listing.status !== 'REMOVED'" :listing="row.listing"
            :status="REQUEST_STATUS[row.status]" :disabled="!canOpen(row)" />
          <view v-else class="books-section">
            <text>{{ LISTING_STATUS.REMOVED }}</text>
            <text class="books-caption">{{ REQUEST_STATUS[row.status] }}</text>
          </view>
        </template>
        <BookStatus :loading="loading" :error="loadError" :empty="requests.length ? '' : '还没有发出购书请求。'" @next="load" />
      </view>
      <template v-else-if="tab === 'wanted'">
        <button v-if="!showWantedForm" class="action action-primary" :disabled="busy" @click="showWantedForm = true">发布求购</button>
        <view v-else class="books-section">
          <text class="books-caption">匹配到新上架的书时会收到站内消息。</text>
          <label class="books-field-group"><text>ISBN</text><input v-model="isbn" class="books-field" :maxlength="40" :disabled="busy" /></label>
          <label class="books-field-group"><text>书名关键词</text><input v-model="keyword" class="books-field" :maxlength="100" :disabled="busy" /></label>
          <text v-if="invalid" class="books-caption">{{ invalid }}</text>
          <view class="books-actions">
            <button class="action action-primary" :disabled="busy || loading || !!invalid" @click="submitWanted">{{ busy ? '正在提交…' : '发布求购' }}</button>
            <button class="action" :disabled="busy" @click="showWantedForm = false; error = ''">关闭</button>
          </view>
        </view>
        <text v-if="error" class="error" role="alert">{{ error }}</text>
        <view v-for="row in wanted" :key="row.id" class="books-section">
          <text v-if="row.keyword" class="books-title">{{ row.keyword }}</text>
          <text v-if="row.isbn">ISBN {{ row.isbn }}</text>
          <view class="books-actions">
            <button class="action books-danger" :disabled="busy || loading" @click="deleteWanted(row.id)">删除求购</button>
          </view>
        </view>
        <BookStatus :loading="loading" :error="loadError" :empty="wanted.length ? '' : '还没有求购记录。'" @next="load" />
      </template>
      <template v-else>
        <view v-if="stats" class="books-section">
          <text class="books-title">收到的评价</text>
          <text>{{ stats.averageScore === null ? '暂无评分' : '平均 ' + stats.averageScore.toFixed(1) + ' 星' }} · {{ stats.tradeCount }} 笔成交</text>
        </view>
        <view v-if="soldListings.length || doneRequests.length" class="system-group">
          <text class="books-title">已成交的书籍</text>
          <text class="books-caption">打开书籍详情可评价交易。</text>
          <BookCard v-for="item in soldListings" :key="item.id" :listing="item" />
          <template v-for="row in doneRequests" :key="row.id">
            <BookCard v-if="row.listing.status !== 'REMOVED'" :listing="row.listing" />
          </template>
        </view>
        <BookStatus :loading="loading" :error="loadError"
          :empty="soldListings.length || doneRequests.length ? '' : '还没有可以评价的交易。'" @next="load" />
      </template>
    </template>
  </view>
</template>

<style>
@import './books.css';
</style>
