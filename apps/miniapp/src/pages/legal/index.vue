<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { findLegalDocument } from '../../utils/legal'

const document = ref<ReturnType<typeof findLegalDocument>>()
const failed = ref(false)

onLoad(query => {
  document.value = findLegalDocument(query?.document)
  if (document.value) uni.setNavigationBarTitle({ title: document.value.title })
})

function copyLink(url: string) {
  uni.setClipboardData({
    data: url,
    fail: () => uni.showToast({ title: '复制失败，请手动复制网址', icon: 'none' }),
  })
}
</script>

<template>
  <web-view v-if="document && !failed" :src="document.url" @error="failed = true" />
  <view v-else class="legal-message">
    <template v-if="document">
      <text>页面加载失败。你可以在浏览器中打开此网址。</text>
      <text class="legal-url" selectable>{{ document.url }}</text>
      <button @tap="copyLink(document.url)">复制网址</button>
    </template>
    <text v-else>找不到这份法律文件。</text>
  </view>
</template>

<style scoped>
.legal-message { display: grid; gap: var(--tl-space-3); padding: var(--tl-space-4); }
.legal-url { overflow-wrap: anywhere; }
</style>
