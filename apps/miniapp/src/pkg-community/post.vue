<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { sessionUser } from '../api/client'
import { communityApi, communityError, FEED_PAGE_SIZE, REPORT_LABELS, type Post, type ReportCategory } from '../api/community'
import PostBody from './PostBody.vue'
import ProfileLink from './ProfileLink.vue'
import Status from './Status.vue'
import { dateLabel, routeId } from './text'
import { useList } from './useList'
import { usePostReading } from './usePostReading'
import { appearance, usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const post = shallowRef<Post>()
const opening = ref(false)
const openError = ref('')
const like = shallowRef<{ liked: boolean; count: number }>()
const likeBusy = ref(false)
const likeError = ref('')
const replyBody = ref('')
const replyTarget = shallowRef<{ id: string; name: string }>()
const replyBusy = ref(false)
const replyError = ref('')
const replyNotice = ref('')
const showReport = ref(false)
const reportCategory = ref<ReportCategory | ''>('')
const reportDetails = ref('')
const reported = ref(false)
const reportBusy = ref(false)
const reportError = ref('')
let id = ''
const replies = useList(cursor => communityApi.comments(id, cursor), FEED_PAGE_SIZE, '回复加载失败，请重试。')
usePostReading(() => post.value?.id)

async function loadPost() {
  if (!id) {
    openError.value = '缺少帖子地址，请从社区进入。'
    return
  }
  opening.value = true
  openError.value = ''
  try {
    post.value = await communityApi.post(id)
    void replies.reload()
  } catch (e) {
    openError.value = communityError(e, '帖子加载失败，请重试。')
  } finally {
    opening.value = false
  }
}

async function updateLike(toggle = false) {
  const owner = sessionUser.value?.id
  if (!owner || likeBusy.value) return
  likeBusy.value = true
  likeError.value = ''
  try {
    const result = toggle ? await communityApi.setLike(id, !like.value?.liked) : await communityApi.likeState(id)
    if (owner === sessionUser.value?.id) like.value = result
  } catch (e) {
    if (owner === sessionUser.value?.id) likeError.value = communityError(e, '点赞状态更新失败，请重试。')
  } finally {
    if (owner === sessionUser.value?.id) likeBusy.value = false
  }
}

function chooseReply(commentId: string, name: string) {
  replyTarget.value = { id: commentId, name }
  uni.pageScrollTo({ selector: '#reply-form', duration: 200 })
}

async function submitReply() {
  const current = post.value
  const owner = sessionUser.value?.id
  const body = replyBody.value.trim()
  if (!current || !owner || !body || replyBusy.value) return
  replyBusy.value = true
  replyError.value = ''
  replyNotice.value = ''
  try {
    const reply = await communityApi.reply(id, body, replyTarget.value?.id)
    if (owner !== sessionUser.value?.id) return
    replyBody.value = ''
    replyTarget.value = undefined
    if (reply.visible === false) replyNotice.value = reply.hint || '回复已提交，正在等待审核。'
    else {
      replyNotice.value = '回复已发布。'
      post.value = { ...current, _count: { ...current._count, comments: current._count.comments + 1 } }
      void replies.reload()
    }
  } catch (e) {
    if (owner === sessionUser.value?.id) replyError.value = communityError(e, '回复提交失败，请重试。')
  } finally {
    if (owner === sessionUser.value?.id) replyBusy.value = false
  }
}

async function submitReport() {
  const owner = sessionUser.value?.id
  if (!owner || !reportCategory.value || reportBusy.value || reported.value) return
  reportBusy.value = true
  reportError.value = ''
  try {
    await communityApi.report(id, reportCategory.value, reportDetails.value.trim() || undefined)
    if (owner !== sessionUser.value?.id) return
    reported.value = true
    showReport.value = false
    reportDetails.value = ''
  } catch (e) {
    if (owner === sessionUser.value?.id) reportError.value = communityError(e, '举报提交失败，请重试。')
  } finally {
    if (owner === sessionUser.value?.id) reportBusy.value = false
  }
}

watch(() => sessionUser.value?.id, () => {
  like.value = undefined
  likeBusy.value = false
  likeError.value = ''
  replyTarget.value = undefined
  replyBody.value = ''
  replyBusy.value = false
  replyError.value = ''
  replyNotice.value = ''
  showReport.value = false
  reportCategory.value = ''
  reportDetails.value = ''
  reported.value = false
  reportBusy.value = false
  reportError.value = ''
  if (post.value) void updateLike()
})
watch(() => post.value?.id, () => { void updateLike() })
onLoad(query => {
  id = routeId(query?.id)
  void loadPost()
})
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <Status v-if="!post" :loading="opening" :error="openError" @next="loadPost" />
    <template v-else>
      <view class="forum-card">
        <view class="community-header">
          <view v-if="post.pinnedAt || post.featuredAt" class="community-tag">{{ [post.pinnedAt && '置顶', post.featuredAt && '精华'].filter(Boolean).join(' · ') }}</view>
          <view class="page-title community-heading" role="heading">{{ post.title || '无标题帖子' }}</view>
          <view class="community-caption post-byline"><ProfileLink :author="post.author" /> · {{ dateLabel(post.createdAt, true) }}</view>
        </view>

        <PostBody :body="post.body" />
        <view v-if="post.topics?.length" class="community-actions post-topics">
          <navigator v-for="{ topic } in post.topics" :key="topic.id" class="community-link" :url="'/pkg-community/topic?id=' + encodeURIComponent(topic.id)">#{{ topic.name }}</navigator>
        </view>
        <view class="post-actions">
          <view v-if="sessionUser" class="community-actions">
            <button class="community-link" :disabled="likeBusy" :aria-pressed="like?.liked" @click="updateLike(!!like)">
              {{ likeBusy ? '正在更新…' : like ? `${like.liked ? '已赞' : '点赞'} · ${like.count}` : '读取点赞状态' }}
            </button>
            <button v-if="!reported" class="community-link" :disabled="reportBusy" @click="showReport = !showReport">{{ showReport ? '取消举报' : '举报' }}</button>
            <text v-else class="community-caption" role="status">举报已提交</text>
          </view>
          <navigator v-else class="community-link" url="/pages/me/index" open-type="switchTab">登录后回复、点赞或举报</navigator>
          <text v-if="likeError" class="community-notice error" role="alert">{{ likeError }}</text>
        </view>
      </view>

      <view v-if="showReport" class="community-section community-form forum-card">
        <view class="page-title">举报原因</view>
        <radio-group @change="reportCategory = $event.detail.value as ReportCategory">
          <label v-for="(label, value) in REPORT_LABELS" :key="value" class="post-option">
            <radio :value="value" :checked="reportCategory === value" :disabled="reportBusy" :color="appearance.accentFill" /><text>{{ label }}</text>
          </label>
        </radio-group>
        <label>
          <text>补充说明（选填）</text>
          <textarea v-model="reportDetails" class="community-field community-textarea" :maxlength="1000" :disabled="reportBusy"
            placeholder="补充与举报相关的情况" placeholder-style="color: var(--tl-placeholder)" />
        </label>
        <text v-if="reportError" class="error" role="alert">{{ reportError }}</text>
        <button class="action action-primary" :disabled="!reportCategory || reportBusy" @click="submitReport">{{ reportBusy ? '正在提交…' : '提交举报' }}</button>
      </view>

      <view class="community-section">
        <view class="page-title" role="heading">回复 · {{ post._count.comments }}</view>
        <view v-if="replies.items.value.length" class="reply-list">
          <view v-for="comment in replies.items.value" :key="comment.id" class="forum-card reply-row">
            <view class="community-caption">{{ comment.floor }} 楼 · <ProfileLink :author="comment.author" /> · {{ dateLabel(comment.createdAt) }}</view>
            <PostBody :body="comment.body" />
            <button v-if="sessionUser" class="community-link" :disabled="replyBusy" @click="chooseReply(comment.id, comment.author.displayName)">回复此楼</button>
            <view v-for="nested in comment.replies" :key="nested.id" class="reply-nested">
              <view class="community-caption"><ProfileLink :author="nested.author" /> · {{ dateLabel(nested.createdAt) }}</view>
              <PostBody :body="nested.body" />
            </view>
          </view>
        </view>
        <Status :loading="replies.loading.value" :error="replies.error.value" :more="replies.more.value"
          :empty="replies.items.value.length ? '' : '暂无回复。'" @next="replies.next" />
      </view>

      <view v-if="sessionUser" id="reply-form" class="community-section community-form forum-card">
        <view class="community-detail">
          <view class="page-title" role="heading">{{ replyTarget ? `回复 ${replyTarget.name}` : '写回复' }}</view>
          <button v-if="replyTarget" class="community-link" :disabled="replyBusy" @click="replyTarget = undefined">取消楼层回复</button>
        </view>
        <textarea v-model="replyBody" class="community-field community-textarea" :maxlength="2000" :disabled="replyBusy" aria-label="回复正文"
          placeholder="写下你的回复" placeholder-style="color: var(--tl-placeholder)" />
        <text v-if="replyError" class="error" role="alert">{{ replyError }}</text>
        <text v-if="replyNotice" class="community-caption" role="status">{{ replyNotice }}</text>
        <button class="action action-primary" :disabled="replyBusy || !replyBody.trim()" @click="submitReply">{{ replyBusy ? '正在发布…' : '发布回复' }}</button>
      </view>
      <text class="community-caption community-section">圈主请前往网站或 App 使用管理工具。</text>
    </template>
  </view>
</template>

<style>
@import './community.css';

.post-byline { margin-top: var(--tl-space-2); }
.post-topics, .post-actions, .reply-list { margin-top: var(--tl-space-3); }
.post-topics .community-link, .post-actions .community-link, .reply-row .community-link { padding-left: 0; }
.reply-row + .reply-row { margin-top: var(--tl-space-3); }
.reply-nested {
  margin-top: var(--tl-space-3);
  padding: var(--tl-space-3);
  border-radius: var(--tl-radius-button);
  background: var(--tl-control);
}
.community-form .post-option { display: flex; align-items: center; min-height: 48px; gap: var(--tl-space-3); }
</style>
