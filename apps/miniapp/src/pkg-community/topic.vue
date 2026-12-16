<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { communityApi, communityError, FEED_PAGE_SIZE, type Topic } from '../api/community'
import FollowButton from './FollowButton.vue'
import PostList from './PostList.vue'
import Status from './Status.vue'
import { routeId } from './text'
import { useList } from './useList'
import { usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const topic = shallowRef<Topic>()
const opening = ref(false)
const openError = ref('')
let id = ''
const { items, loading, error, more, next, reload } = useList(
  cursor => communityApi.topicFeed(id, cursor), FEED_PAGE_SIZE, '话题帖子加载失败，请重试。',
)

async function loadTopic() {
  if (!id) {
    openError.value = '缺少话题地址，请从社区进入。'
    return
  }
  opening.value = true
  openError.value = ''
  try {
    topic.value = await communityApi.topic(id)
    void reload()
  } catch (e) {
    openError.value = communityError(e, '话题加载失败，请重试。')
  } finally {
    opening.value = false
  }
}

onLoad(query => {
  id = routeId(query?.id)
  void loadTopic()
})
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <Status v-if="!topic" :loading="opening" :error="openError" @next="loadTopic" />
    <template v-else>
      <view class="community-header forum-card">
        <view class="page-title community-heading" role="heading">#{{ topic.name }}</view>
        <text v-if="topic.description" class="community-copy muted">{{ topic.description }}</text>
      </view>
      <view class="community-actions">
        <FollowButton kind="topic" :id="topic.id" />
        <navigator class="community-link" :url="'/pkg-community/compose?topic=' + encodeURIComponent(topic.id)">发帖讨论</navigator>
      </view>
      <view class="community-section">
        <PostList :posts="items" />
        <Status :loading="loading" :error="error" :more="more" :empty="items.length ? '' : '该话题暂时没有帖子。'" @next="next" />
      </view>
    </template>
  </view>
</template>

<style src="./community.css"></style>
