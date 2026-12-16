<script setup lang="ts">
defineOptions({ options: { styleIsolation: 'apply-shared' } })
defineProps<{ loading: boolean; error?: string; empty?: string; more?: boolean }>()
defineEmits<{ (event: 'next'): void }>()
</script>

<template>
  <view v-if="loading" class="books-notice muted" role="status">正在加载…</view>
  <view v-else-if="error" class="books-notice">
    <text class="error" role="alert">{{ error }}</text>
    <button class="action" @click="$emit('next')">重试</button>
  </view>
  <view v-else-if="empty" class="books-notice muted">{{ empty }}</view>
  <button v-else-if="more" class="action" @click="$emit('next')">加载更多</button>
</template>
