<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ApiError, apiGet, sessionUser } from '../api/client'
import { syncApi } from '../api/profile'

const pageSize = 50
const count = ref<number | null>(null)
const subtitle = computed(() => {
  if (count.value === null) return '校内教材低价流转，扫码就能卖'
  if (count.value === 0) return '校内教材低价流转'
  return `你的课程有 ${count.value === pageSize ? pageSize + '+' : count.value} 本在售`
})

watch(() => sessionUser.value?.id, async (owner, _, onCleanup) => {
  count.value = null
  if (!owner) return
  let current = true
  onCleanup(() => { current = false })

  try {
    const { payload } = await syncApi.profile()
    if (!current || !payload?.courses?.length) return
    const page = await apiGet<{ items: { id: string }[] }>(
      '/books/listings/for-my-courses?includeReserved=0&limit=' + pageSize,
    )
    if (current) count.value = page.items.length
  } catch (e) {
    if (current) console.warn('二手书入口数量加载失败', e instanceof ApiError ? e.status : e instanceof Error ? e.name : typeof e)
  }
}, { immediate: true, flush: 'sync' })
</script>

<template>
  <view class="system-group">
    <navigator class="system-row" url="/pkg-books/index">
      <view class="entry-icon" aria-hidden="true"><view class="book-icon" /></view>
      <view class="entry-copy">
        <text class="entry-title">二手书</text>
        <text class="entry-caption muted">{{ subtitle }}</text>
      </view>
      <text class="muted" aria-hidden="true">→</text>
    </navigator>
  </view>
</template>

<style scoped>
.entry-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--tl-radius-button);
  background: var(--tl-control);
  background: color-mix(in srgb, var(--tl-accent-fill) 13%, var(--tl-surface));
  color: var(--tl-accent-text);
}
.book-icon {
  box-sizing: border-box;
  position: relative;
  width: 16px;
  height: 19px;
  border: 1.5px solid currentColor;
  border-left-width: 3px;
  border-radius: 3px;
}
.book-icon::after {
  position: absolute;
  top: 5px;
  left: 3px;
  width: 6px;
  height: 3px;
  border-block: 1px solid currentColor;
  content: '';
}
.entry-copy { flex: 1; min-width: 0; }
.entry-title { display: block; font-weight: 600; }
.entry-caption { display: block; font-size: 13px; }
</style>
