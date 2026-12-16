<script setup lang="ts">
import { computed } from 'vue'
import { proseParts } from './text'

const props = defineProps<{ body: string }>()
const parts = computed(() => proseParts(props.body))
</script>

<template>
  <view class="post-body">
    <template v-for="(part, index) in parts" :key="index">
      <image v-if="part.image" class="body-image" :src="part.image" :aria-label="part.text || '帖子图片'" mode="widthFix" lazy-load />
      <text v-else>{{ part.text }}</text>
    </template>
  </view>
</template>

<style scoped>
.post-body { margin-top: var(--tl-space-2); white-space: pre-wrap; }
.body-image { display: block; width: 100%; max-width: 460px; margin: var(--tl-space-2) 0; border-radius: var(--tl-radius-button); }
</style>
