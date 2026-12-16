<script setup lang="ts">
import { onHide, onLoad, onPullDownRefresh, onShow, onUnload } from '@dcloudio/uni-app'
import { computed, ref, shallowRef, watch } from 'vue'
import { BOOK_CONDITIONS, LISTING_STATUS, REPORT_REASONS, REQUEST_STATUS, bookError, booksApi,
  type BookListing, type BuyerRequest, type SellerRequest } from '../api/books'
import { sessionUser } from '../api/client'
import BookStatus from './BookStatus.vue'
import { bookRouteParam, bookYuan, reservationLabel, reservationTime } from './rules'
import { useBookAction } from './useBookAction'

const listing = shallowRef<BookListing>()
const buyerRequest = shallowRef<BuyerRequest>()
const sellerRequests = shallowRef<SellerRequest[]>([])
const loading = ref(false)
const loadError = ref('')
const requestError = ref('')
const photoError = ref('')
const photos = ref<string[]>([])
const form = ref<'' | 'request' | 'report' | 'review'>('')
const contact = ref('')
const text = ref('')
const scoreIndex = ref(4)
const reasonIndex = ref(0)
const reviewed = ref(false)
const reported = ref(false)
const notice = ref('')
const now = ref(Date.now())
const scores = ['1 星', '2 星', '3 星', '4 星', '5 星']
const reasons = Object.keys(REPORT_REASONS) as (keyof typeof REPORT_REASONS)[]
const reasonLabels = reasons.map(reason => REPORT_REASONS[reason])
const { busy, error, run } = useBookAction()
let id = ''
let revision = 0
let timer: ReturnType<typeof setInterval> | undefined

const isSeller = computed(() => !!listing.value && listing.value.sellerId === sessionUser.value?.id)
const open = computed(() => listing.value?.status === 'ON_SALE' || listing.value?.status === 'RESERVED')
const liveRequest = computed(() => buyerRequest.value?.status === 'PENDING' || buyerRequest.value?.status === 'ACCEPTED')
const remaining = computed(() => reservationTime(listing.value?.reservedUntil ?? null, now.value))
const reservation = computed(() => !isSeller.value && listing.value?.status === 'RESERVED'
  && !!listing.value.contact && remaining.value > 0)
const soldContact = computed(() => !isSeller.value && listing.value?.status === 'SOLD' && !!listing.value.contact)
const canReview = computed(() => listing.value?.status === 'SOLD' && !reviewed.value
  && (isSeller.value || buyerRequest.value?.status === 'DONE'))
const cover = computed(() => listing.value?.book.coverUrl?.startsWith('https://') ? listing.value.book.coverUrl : '')
const images = computed(() => [cover.value, ...photos.value].filter(Boolean))

async function loadPhotos(ids: string[], request: number) {
  photoError.value = ''
  const results = await Promise.allSettled(ids.map(photoId => booksApi.photo(photoId)))
  if (request !== revision) return
  photos.value = results.flatMap(result => {
    if (result.status === 'fulfilled' && result.value.publicUrl.startsWith('https://')) return [result.value.publicUrl]
    photoError.value = result.status === 'rejected'
      ? bookError(result.reason, '有照片加载失败，请重试') : '图片地址不可用'
    return []
  })
}

async function load() {
  const owner = sessionUser.value?.id
  if (!owner) return
  if (!id) { loadError.value = '缺少二手书记录编号'; return }
  const request = ++revision
  loading.value = true
  loadError.value = ''
  requestError.value = ''
  photoError.value = ''
  listing.value = undefined
  buyerRequest.value = undefined
  sellerRequests.value = []
  photos.value = []
  try {
    const item = await booksApi.detail(id)
    if (request !== revision) return
    listing.value = item
    now.value = Date.now()
    void loadPhotos(item.photos, request)
    try {
      if (item.sellerId === owner) {
        const rows = await booksApi.sellerRequests(id)
        if (request === revision) sellerRequests.value = rows
      } else {
        const rows = await booksApi.myRequests()
        if (request === revision) buyerRequest.value = rows.find(row => row.listing.id === id &&
          (row.status === 'PENDING' || row.status === 'ACCEPTED' || row.status === 'DONE')) ??
          rows.find(row => row.listing.id === id)
      }
    } catch (e) {
      if (request === revision) requestError.value = bookError(e, '购书请求加载失败，请重试')
    }
  } catch (e) {
    if (request === revision) loadError.value = bookError(e, '二手书详情加载失败，请重试')
  } finally {
    if (request === revision) loading.value = false
  }
}

function copy(value: string) {
  uni.setClipboardData({
    data: value,
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' }),
  })
}

function copySellerContact() {
  const item = listing.value
  if (item?.contact && (soldContact.value || (reservation.value && reservationTime(item.reservedUntil, Date.now()) > 0))) {
    copy(item.contact)
  }
}

function preview(url: string) {
  uni.previewImage({ current: url, urls: images.value, fail: () => { photoError.value = '无法预览图片，请重试' } })
}

function change(requestId: string, action: 'accept' | 'decline' | 'cancel', confirm?: string) {
  void run(() => booksApi.changeRequest(requestId, action), '请求状态更新失败，请重试', load, confirm)
}

function closeListing(action: 'off' | 'sold') {
  const confirm = action === 'off' ? '下架后将关闭尚未完成的购书请求。' : '确认已完成线下交易？'
  void run(() => booksApi[action](id), '上架状态更新失败，请重试', load, confirm)
}

function openForm(value: '' | 'request' | 'report' | 'review') {
  form.value = value
  error.value = ''
  notice.value = ''
  contact.value = ''
  text.value = ''
  reasonIndex.value = 0
  scoreIndex.value = 4
}

function submit() {
  const body = text.value.trim()
  if (form.value === 'request' && contact.value.trim()) {
    void run(() => booksApi.request(id, contact.value.trim(), body || undefined), '购书请求提交失败，请重试', () => {
      openForm('')
      notice.value = '已提交购书请求'
      void load()
    })
  } else if (form.value === 'report') {
    void run(() => booksApi.report(id, reasons[reasonIndex.value], body || undefined), '举报提交失败，请重试', () => {
      openForm('')
      reported.value = true
      notice.value = '举报已提交'
    })
  } else if (form.value === 'review' && body) {
    void run(() => booksApi.review(id, scoreIndex.value + 1, body), '评价提交失败，请重试', () => {
      openForm('')
      reviewed.value = true
      notice.value = '评价已提交'
    })
  }
}

function changeChoice(event: { detail: { value: string | number } }) {
  if (form.value === 'review') scoreIndex.value = Number(event.detail.value)
  else reasonIndex.value = Number(event.detail.value)
}

function stopTimer() {
  clearInterval(timer)
  timer = undefined
}

watch(() => sessionUser.value?.id, () => {
  revision++
  loading.value = false
  listing.value = undefined
  buyerRequest.value = undefined
  sellerRequests.value = []
  photos.value = []
  reviewed.value = false
  reported.value = false
  openForm('')
}, { flush: 'sync' })

onLoad(query => { id = bookRouteParam(query?.id) })
onShow(() => {
  stopTimer()
  now.value = Date.now()
  timer = setInterval(() => {
    const previous = remaining.value
    now.value = Date.now()
    if (previous > 0 && remaining.value === 0) void load()
  }, 1000)
  void load()
})
onHide(stopTimer)
onUnload(() => { revision++; stopTimer() })
onPullDownRefresh(async () => {
  try {
    await load()
  } finally {
    uni.stopPullDownRefresh()
  }
})
</script>

<template>
  <view class="page-content books-page">
    <navigator v-if="!sessionUser" class="action action-primary" open-type="switchTab" url="/pages/me/index">登录后查看书籍详情</navigator>
    <template v-else>
      <BookStatus v-if="!listing" :loading="loading" :error="loadError" @next="load" />
      <template v-else>
        <view v-if="reservation || soldContact" class="books-section books-reservation">
          <text class="books-title">{{ soldContact ? '已成交' : '卖家已接受你的请求' }}</text>
          <text v-if="reservation">剩余 {{ reservationLabel(remaining) }}</text>
          <text class="books-note">卖家联系方式：{{ listing.contact }}</text>
          <view class="books-actions">
            <button class="action action-primary" @click="copySellerContact">{{ soldContact ? '复制' : '复制联系方式' }}</button>
            <button v-if="reservation && buyerRequest?.status === 'ACCEPTED'" class="action" :disabled="busy"
              @click="change(buyerRequest.id, 'cancel', '取消后书籍将重新开放购买。')">取消预订</button>
          </view>
        </view>
        <view class="books-section">
          <text class="page-title" role="heading">{{ listing.book.title }}</text>
          <text v-if="listing.book.author || listing.book.publisher || listing.book.edition" class="books-caption">
            {{ [listing.book.author, listing.book.publisher, listing.book.edition].filter(Boolean).join(' · ') }}
          </text>
          <text class="books-caption">ISBN {{ listing.book.isbn }}</text>
          <view class="books-actions">
            <text class="books-price">¥{{ bookYuan(listing.price) }}</text>
            <text>{{ LISTING_STATUS[listing.status] }} · {{ BOOK_CONDITIONS[listing.condition] }}{{ listing.hasNotes ? ' · 有笔记' : '' }}</text>
          </view>
          <text class="books-caption">卖家 {{ listing.seller.displayName }}</text>
          <text v-if="listing.book.courseTags.length" class="books-caption">课程 {{ listing.book.courseTags.map(tag => tag.courseName).join(' · ') }}</text>
          <text v-if="listing.spot" class="books-note">交接地点：{{ listing.spot }}</text>
          <text v-if="listing.note" class="books-note">{{ listing.note }}</text>
          <view v-if="images.length" class="books-actions">
            <image v-for="(url, index) in images" :key="index" class="books-photo" :src="url" mode="aspectFill"
              aria-label="查看书籍图片" @click="preview(url)" />
          </view>
          <BookStatus v-if="photoError" :loading="false" :error="photoError" @next="load" />
        </view>

        <BookStatus v-if="loading || requestError" :loading="loading" :error="requestError" @next="load" />
        <view v-if="isSeller" class="books-section">
          <text class="books-title">购书请求</text>
          <text v-if="!sellerRequests.length && !loading && !requestError" class="books-caption">暂无购书请求。</text>
          <view v-for="row in sellerRequests" :key="row.id" class="books-section">
            <text>{{ row.buyer.displayName }} · {{ REQUEST_STATUS[row.status] }}</text>
            <text v-if="row.message" class="books-note">{{ row.message }}</text>
            <view v-if="row.status === 'PENDING' && open" class="books-actions">
              <button v-if="listing.status === 'ON_SALE'" class="action action-primary" :disabled="busy" @click="change(row.id, 'accept')">接受</button>
              <button class="action" :disabled="busy" @click="change(row.id, 'decline')">拒绝</button>
            </view>
            <template v-if="row.status === 'ACCEPTED' && remaining > 0">
              <text class="books-note">买家联系方式：{{ row.buyerContact }}</text>
              <view class="books-actions">
                <button class="action" @click="copy(row.buyerContact)">复制联系方式</button>
                <button class="action action-primary" :disabled="busy" @click="closeListing('sold')">已成交</button>
                <button class="action" :disabled="busy" @click="change(row.id, 'cancel', '取消后书籍将重新开放购买。')">取消预订</button>
              </view>
            </template>
          </view>
          <view v-if="open" class="books-actions">
            <button class="action books-danger" :disabled="busy" @click="closeListing('off')">下架</button>
          </view>
        </view>
        <view v-else-if="buyerRequest && !reservation" class="books-section">
          <text>我的请求 · {{ REQUEST_STATUS[buyerRequest.status] }}</text>
          <view v-if="open && buyerRequest.status === 'PENDING'" class="books-actions">
            <button class="action" :disabled="busy" @click="change(buyerRequest.id, 'cancel', '确认撤回购书请求？')">撤回请求</button>
          </view>
        </view>

        <view v-if="!form" class="books-actions">
          <button v-if="!isSeller && listing.status === 'ON_SALE' && !liveRequest && !loading && !requestError"
            class="action action-primary" :disabled="busy" @click="openForm('request')">我想要</button>
          <button v-if="canReview" class="action" :disabled="busy" @click="openForm('review')">评价交易</button>
          <button v-if="!isSeller && !reported && (open || listing.status === 'SOLD')"
            class="action" :disabled="busy" @click="openForm('report')">举报</button>
        </view>
        <view v-else class="books-section">
          <text class="books-title" role="heading">{{ form === 'request' ? '购书请求' : form === 'review' ? '评价交易' : '举报二手书' }}</text>
          <label v-if="form === 'request'" class="books-field-group">
            <text>我的联系方式（必填，仅卖家可见）</text>
            <input v-model="contact" class="books-field" :maxlength="60" :disabled="busy" />
          </label>
          <picker v-if="form !== 'request'" :range="form === 'review' ? scores : reasonLabels"
            :value="form === 'review' ? scoreIndex : reasonIndex" :disabled="busy" @change="changeChoice">
            <view class="action">{{ form === 'review' ? scores[scoreIndex] : reasonLabels[reasonIndex] }} ▾</view>
          </picker>
          <label class="books-field-group">
            <text>{{ form === 'review' ? '一句话评价（必填）' : '补充说明（选填）' }}</text>
            <textarea v-model="text" class="books-field books-area" :maxlength="form === 'report' ? 300 : 200" :disabled="busy" />
          </label>
          <view class="books-actions">
            <button class="action action-primary"
              :disabled="busy || (form === 'request' && !contact.trim()) || (form === 'review' && !text.trim())"
              @click="submit">{{ busy ? '正在提交…' : '提交' }}</button>
            <button class="action" :disabled="busy" @click="openForm('')">返回</button>
          </view>
        </view>
        <text v-if="error" class="error" role="alert">{{ error }}</text>
        <text v-if="notice" class="books-caption" role="status">{{ notice }}</text>
      </template>
    </template>
  </view>
</template>

<style>
@import './books.css';
</style>
