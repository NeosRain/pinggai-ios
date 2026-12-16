<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { communityApi, communityError, FEED_PAGE_SIZE, type CommunityFeedSort, type Topic } from '../api/community'
import { sessionUser } from '../api/client'
import PostList from './PostList.vue'
import Status from './Status.vue'
import { useList } from './useList'
import { usePageAppearance } from '../utils/appearance'
// #ifdef COMMUNITY
import BooksEntryCard from '../components/BooksEntryCard.vue'
import { COMMUNITY_ENABLED } from '../config/features'
// #endif

const pageTheme = usePageAppearance()

const tabs = [
  { key: 'recommended', label: '推荐' },
  { key: 'following', label: '关注' },
  { key: 'latest', label: '最新' },
] as const
const sort = ref<CommunityFeedSort>('recommended')
const hot = shallowRef<(Topic & { postCount: number })[]>([])
const hotLoading = ref(false)
const hotError = ref('')
const { items, loading, error, more, clear, next, reload } = useList(
  (cursor, page) => communityApi.feed(sort.value, cursor, page), FEED_PAGE_SIZE, '帖子加载失败，请重试。',
)

async function loadHot() {
  hotLoading.value = true
  hotError.value = ''
  try {
    hot.value = await communityApi.hotTopics()
  } catch (e) {
    hotError.value = communityError(e, '热门话题加载失败，请重试。')
  } finally {
    hotLoading.value = false
  }
}

watch([sort, () => sort.value === 'following' && sessionUser.value?.id], () => {
  if (sort.value === 'following' && !sessionUser.value) clear()
  else void reload()
})
onLoad(() => {
  void reload()
  void loadHot()
})
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <view class="community-header">
      <view class="page-title community-heading" role="heading">校园社区</view>
      <view class="community-actions home-actions">
        <navigator class="community-link" url="/pkg-community/directory">圈子目录</navigator>
        <navigator class="community-link" url="/pkg-community/rules">社区准则</navigator>
        <navigator class="action action-primary" url="/pkg-community/compose">发帖</navigator>
      </view>
    </view>

    <!-- #ifdef COMMUNITY -->
    <view v-if="COMMUNITY_ENABLED" class="books-entry"><BooksEntryCard /></view>
    <!-- #endif -->

    <view class="system-group hot-topics">
      <view class="page-title" role="heading">热门话题</view>
      <view v-if="hot.length" class="community-actions">
        <navigator v-for="topic in hot" :key="topic.id" class="community-link hot-topic" :url="'/pkg-community/topic?id=' + encodeURIComponent(topic.id)">
          #{{ topic.name }} <text class="community-caption">{{ topic.postCount }} 篇</text>
        </navigator>
      </view>
      <Status :loading="hotLoading" :error="hotError" :empty="hot.length ? '' : '暂时没有热门话题。'" @next="loadHot" />
    </view>

    <view class="community-section">
      <view class="community-tabs" aria-label="帖子排序">
        <button v-for="tab in tabs" :key="tab.key" class="community-link" :class="{ selected: sort === tab.key }" :aria-pressed="sort === tab.key" @click="sort = tab.key">{{ tab.label }}</button>
      </view>
      <navigator v-if="sort === 'following' && !sessionUser" class="community-link" url="/pages/me/index" open-type="switchTab">登录后查看关注动态</navigator>
      <template v-else>
        <PostList :posts="items" />
        <Status :loading="loading" :error="error" :more="more" :empty="items.length ? '' : '暂无帖子。'" @next="next" />
      </template>
    </view>
  </view>
</template>

<style>
@import './community.css';

.home-actions { margin-top: var(--tl-space-3); }
.home-actions .community-link { padding-left: 0; padding-right: var(--tl-space-3); }
.home-actions .action { margin-left: auto; padding-inline: var(--tl-space-4); }
.books-entry { margin-bottom: var(--tl-space-4); }
.hot-topics { padding: var(--tl-space-4); }
.hot-topics .community-actions { margin-top: var(--tl-space-2); }
.hot-topics .hot-topic {
  gap: var(--tl-space-2);
  border-radius: var(--tl-radius-button);
  background: var(--tl-control);
}
</style>
