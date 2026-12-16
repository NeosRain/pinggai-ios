<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { sessionUser } from '../api/client'
import { communityError, REPORT_LABELS } from '../api/community'
import { trustApi, type TrustLevel } from '../api/trust'
import Status from './Status.vue'
import { usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const level = shallowRef<TrustLevel>()
const loading = ref(false)
const error = ref('')
const rules = [
  { name: 'TL0', text: '新成员从这里开始。每天可发帖 3 篇、回复 10 条、点赞 10 次。' },
  { name: 'TL1', text: '每天可发帖 10 篇、回复 50 条、点赞 30 次。' },
  { name: 'TL2', text: '每天可点赞 50 次，可发布站外链接、发布多图和申请建圈。发图需取得图片发布资格，建圈需审核。' },
  { name: 'TL3', text: '晋升需通过社区准则小测。每天可点赞 100 次。' },
  { name: 'TL4', text: '由管理员授予或撤销，每天可点赞 100 次。' },
]

async function load() {
  const owner = sessionUser.value?.id
  level.value = undefined
  error.value = ''
  if (!owner) return
  loading.value = true
  try {
    const snapshot = await trustApi.level()
    if (sessionUser.value?.id === owner) level.value = snapshot
  } catch (e) {
    if (sessionUser.value?.id === owner) error.value = communityError(e, '信任等级加载失败，请重试。')
  } finally {
    loading.value = false
  }
}

function formatCondition(key: string, value: number) {
  if (key.startsWith('readSeconds')) return `${Math.floor(value / 60)} 分钟 ${value % 60} 秒`
  if (key.startsWith('readPosts')) return `${value} 篇`
  if (key.startsWith('visitDays') || key.startsWith('activeDays')) return `${value} 天`
  if (key === 'quizPassed') return value ? '已通过' : '未通过'
  return String(value)
}

onShow(load)
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <view class="community-header forum-card">
      <view class="page-title" role="heading">讨论秩序</view>
      <text class="community-copy">选择适合内容的圈子，回复围绕主题。讨论观点时尊重对方，保护自己与他人的隐私，发布资料前确认有权分享。</text>
    </view>

    <view class="system-group trust-panel">
      <view class="page-title" role="heading">我的信任等级</view>
      <navigator v-if="!sessionUser" url="/pages/me/index" open-type="switchTab" class="community-link">登录后查看</navigator>
      <template v-else>
        <Status :loading="loading" :error="error" @next="load" />
        <template v-if="level">
          <text class="community-copy trust-current">TL{{ level.trustLevel }} · {{ level.trustName }}</text>
          <text v-if="level.muted" class="community-caption error">账号处于禁言期。</text>
          <template v-if="level.trustConditions?.length">
            <text class="community-copy">晋升 TL{{ level.trustLevel + 1 }} 的条件</text>
            <view v-for="condition in level.trustConditions" :key="condition.key" class="system-row trust-condition">
              <view>
                <text>{{ condition.label }}</text>
                <text class="community-caption">当前 {{ formatCondition(condition.key, condition.current) }} · 要求 {{ formatCondition(condition.key, condition.required) }}</text>
              </view>
              <text class="trust-state" :class="condition.met ? 'community-tag' : 'community-caption'">{{ condition.met ? '已达成' : '未达成' }}</text>
            </view>
            <text v-if="level.trustConditions.every(condition => condition.met)" class="community-caption">条件已达成，服务端每天统一复核晋级。</text>
          </template>
          <text v-else-if="level.trustLevel === 3" class="community-caption">TL4 由管理员授予。</text>
        </template>
        <navigator class="community-link" url="/pkg-community/quiz">参加社区准则小测</navigator>
      </template>
    </view>

    <view class="community-section forum-card">
      <view class="page-title" role="heading">信任等级</view>
      <text class="community-copy muted">信任等级由服务端根据参与和违规记录判定，仅本人可查看。</text>
      <view v-for="rule in rules" :key="rule.name" class="rules-level">
        <text class="community-tag">{{ rule.name }}</text><text>{{ rule.text }}</text>
      </view>
    </view>
    <view class="community-section forum-card">
      <view class="page-title" role="heading">新人限制</view>
      <text class="community-copy">TL0 和 TL1 获得图片发布资格后，每篇可附一张站内图片。每日额度在北京时间 00:00 恢复。站内禁言期间无法发帖、回复或申请建圈。</text>
    </view>
    <view class="community-section forum-card">
      <view class="page-title" role="heading">举报</view>
      <text class="community-copy">可按{{ Object.values(REPORT_LABELS).join('、') }}五类举报。补充说明可帮助复核人员了解上下文。</text>
      <text class="community-copy">待处理举报累计达到 3 个计数时，帖子会自动隐藏并等待复核。未被禁言的 TL2 成员每人计 1，TL3 和 TL4 每人计 2。对处置有异议可在网站或 App 申诉。</text>
    </view>
  </view>
</template>

<style>
@import './community.css';

.trust-panel { padding: var(--tl-space-4); }
.trust-panel .community-link { padding-left: 0; }
.trust-current { font-weight: 600; }
.trust-condition { justify-content: space-between; padding-inline: 0; }
.trust-state { flex-shrink: 0; }
.rules-level { display: flex; align-items: baseline; gap: var(--tl-space-3); padding-top: var(--tl-space-3); }
.rules-level .community-tag { flex-shrink: 0; }
</style>
