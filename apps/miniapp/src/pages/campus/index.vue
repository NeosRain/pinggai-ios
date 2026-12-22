<script setup lang="ts">
import { usePageAppearance } from '../../utils/appearance'
import { computed, ref, shallowRef, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { apiGet, sessionUser } from '../../api/client'
import { CAMPUS_GROUPS, type CampusLink } from '../../utils/campus'

const pageTheme = usePageAppearance()

const links = shallowRef<CampusLink[]>([])
const loading = ref(false)
const error = ref('')
const groups = computed(() => CAMPUS_GROUPS.map(group => ({
  ...group,
  links: links.value.filter(link => link.group === group.id),
})).filter(group => group.links.length))

let revision = 0
async function refresh() {
  const current = ++revision
  links.value = []
  error.value = ''
  loading.value = !!sessionUser.value
  if (!sessionUser.value) return
  try {
    const { school } = await apiGet<{ school: { id: string } | null }>('/me/school')
    if (current !== revision || !school) return
    const detail = await apiGet<{ id: string; links: CampusLink[] }>(`/schools/${encodeURIComponent(school.id)}`)
    if (current === revision && detail.id === school.id) links.value = detail.links
  } catch (cause) {
    if (current === revision) error.value = cause instanceof Error ? cause.message : '校园入口加载失败'
  } finally {
    if (current === revision) loading.value = false
  }
}
onShow(refresh)
watch(() => sessionUser.value?.id, refresh, { flush: 'sync' })

function copyLink(url: string) {
  uni.setClipboardData({
    data: url,
    showToast: false,
    success: () => uni.showToast({ title: '链接已复制，请在浏览器中打开', icon: 'none' }),
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' }),
  })
}
</script>

<template>
  <view class="page-content campus-page" :style="pageTheme">
    <!-- #ifdef COMMUNITY -->
    <navigator class="system-group system-row campus-bank" url="/pkg-bank/index">
      <text class="campus-link-copy">本校题库</text><text class="campus-copy-label">按课表刷题 ›</text>
    </navigator>
    <!-- #endif -->
    <view v-if="loading" class="campus-intro muted">正在加载校园入口…</view>
    <view v-else-if="error" class="campus-intro muted">{{ error }}</view>
    <view v-else-if="!links.length" class="campus-intro muted">你们学校还没接入，帮我们适配 →</view>
    <view v-else class="campus-intro muted">点击入口复制链接，再到浏览器打开。</view>
    <view v-for="group in groups" :key="group.id" class="campus-group">
      <view class="campus-group-heading">
        <text class="page-title" role="heading">{{ group.name }}</text>
        <text class="campus-group-description muted">{{ group.description }}</text>
      </view>
      <view class="system-group">
        <button v-for="link in group.links" :key="link.id" class="system-row campus-link"
          :aria-label="'复制' + link.name + '链接'" @click="copyLink(link.url)">
          <view class="campus-link-copy">
            <text class="campus-link-name">{{ link.name }}</text>
            <text class="campus-link-description muted">{{ link.description }}</text>
            <text v-if="link.note" class="campus-link-description muted">{{ link.note }}</text>
          </view>
          <text class="campus-copy-label">复制链接</text>
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped>
.campus-bank { margin-bottom: var(--tl-space-4); font-weight: 600; }
.campus-intro {
  font-size: 14px;
}
.campus-group { margin-top: var(--tl-space-4); }
.campus-group-heading { margin-bottom: var(--tl-space-2); }
.campus-group-description { display: block; margin-top: 3px; font-size: 12px; }
.campus-link:active { background: var(--tl-control); }
.campus-link-copy { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.campus-link-name { font-size: 14px; font-weight: 600; }
.campus-link-description { font-size: 12px; line-height: 16px; }
.campus-copy-label { flex: none; color: var(--tl-accent-text); font-size: 12px; }
</style>
