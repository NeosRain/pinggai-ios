<script setup lang="ts">
import { computed } from 'vue'
import { BOOK_CONDITIONS, LISTING_STATUS, type BookListing } from '../api/books'
import { bookDetailUrl, bookYuan } from './rules'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const props = defineProps<{ listing: BookListing; status?: string; disabled?: boolean }>()
const cover = computed(() => props.listing.book.coverUrl?.startsWith('https://') ? props.listing.book.coverUrl : '')

function open() {
  if (props.disabled) return
  uni.navigateTo({
    url: bookDetailUrl(props.listing.id),
    fail: () => uni.showToast({ title: '无法打开书籍详情，请重试', icon: 'none' }),
  })
}
</script>

<template>
  <view class="books-card" :class="{ 'books-card-open': !disabled }"
    :role="disabled ? undefined : 'button'" @click="open">
    <image v-if="cover" class="books-cover" :src="cover" mode="aspectFill" lazy-load aria-label="书籍封面" />
    <view class="books-card-content">
      <text class="books-title">{{ listing.book.title }}</text>
      <text v-if="listing.book.author || listing.book.publisher" class="books-caption">{{ [listing.book.author, listing.book.publisher].filter(Boolean).join(' · ') }}</text>
      <text class="books-caption">{{ BOOK_CONDITIONS[listing.condition] }}{{ listing.hasNotes ? ' · 有笔记' : '' }} · {{ status || LISTING_STATUS[listing.status] }}</text>
      <text v-if="listing.book.courseTags.length" class="books-caption">{{ listing.book.courseTags.map(tag => tag.courseName).join(' · ') }}</text>
    </view>
    <text class="books-price">¥{{ bookYuan(listing.price) }}</text>
  </view>
</template>
