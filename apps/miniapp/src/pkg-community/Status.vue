<script setup lang="ts">
defineOptions({ options: { styleIsolation: 'apply-shared' } })
defineProps<{ loading: boolean; error?: string; more?: boolean; empty?: string }>()
defineEmits<{ (event: 'next'): void }>()
</script>

<template>
  <view v-if="loading" class="community-notice muted" role="status">正在加载…</view>
  <view v-else-if="error" class="community-notice">
    <text class="error" role="alert">{{ error }}</text>
    <button class="community-link" @click="$emit('next')">重试</button>
  </view>
  <template v-else>
    <view v-if="empty" class="community-notice muted">{{ empty }}</view>
    <button v-if="more" class="community-link" @click="$emit('next')">加载更多</button>
  </template>
</template>
