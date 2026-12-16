<script setup lang="ts">
import type { Post } from '../api/community'
import { dateLabel } from './text'
import ProfileLink from './ProfileLink.vue'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
defineProps<{ posts: Post[] }>()
</script>

<template>
  <view v-if="posts.length" class="post-list">
    <view v-for="post in posts" :key="post.id" class="forum-card post-row">
      <view v-if="post.pinnedAt || post.featuredAt" class="community-tag">{{ [post.pinnedAt && '置顶', post.featuredAt && '精华'].filter(Boolean).join(' · ') }}</view>
      <navigator v-if="post.visibility === 'PUBLIC'" :url="'/pkg-community/post?id=' + encodeURIComponent(post.id)" class="post-link">
        <text class="post-title">{{ post.title || '无标题帖子' }}</text>
        <text class="post-excerpt">{{ post.body.replace(/!\[[^\]]*\]\([^)]+\)/g, '〔图片〕') }}</text>
      </navigator>
      <view v-else>
        <text class="post-title">{{ post.title || '无标题帖子' }}</text>
        <text class="community-copy">{{ post.body }}</text>
        <text class="community-caption">{{ post.visibility === 'COHORT' ? '同届可见' : '仅成员可见' }} · 前往网站或 App 的社团频道参与讨论</text>
      </view>
      <view class="community-caption"><ProfileLink :author="post.author" /> · {{ dateLabel(post.createdAt) }} · {{ post._count.comments }} 条回复</view>
      <view v-if="post.topics?.length" class="community-actions">
        <navigator v-for="{ topic } in post.topics" :key="topic.id" :url="'/pkg-community/topic?id=' + encodeURIComponent(topic.id)" class="community-link">#{{ topic.name }}</navigator>
      </view>
    </view>
  </view>
</template>

<style scoped>
.post-row { padding: var(--tl-space-4); }
.post-row + .post-row { margin-top: var(--tl-space-3); }
.post-link { display: block; min-height: 48px; color: var(--tl-fg); }
.post-title { display: block; font-size: 17px; font-weight: 600; }
.post-excerpt {
  display: -webkit-box;
  margin: var(--tl-space-1) 0 var(--tl-space-2);
  overflow: hidden;
  font-size: 14px;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}
.post-row .community-caption { margin-top: var(--tl-space-1); }
.post-row .community-link { padding-left: 0; padding-right: var(--tl-space-3); }
</style>
