<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { communityApi, communityError, FEED_PAGE_SIZE, type Board, type BoardFeedSort } from '../api/community'
import { sessionUser } from '../api/client'
import FollowButton from './FollowButton.vue'
import PostList from './PostList.vue'
import Status from './Status.vue'
import { routeId } from './text'
import { useList } from './useList'
import { usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const tabs = [
  { key: 'latest', label: '最新' },
  { key: 'featured', label: '精华' },
  { key: 'pinned', label: '置顶' },
] as const
const sort = ref<BoardFeedSort>('latest')
const board = shallowRef<Board>()
const opening = ref(false)
const openError = ref('')
let id = ''
const { items, loading, error, more, clear, next, reload } = useList(
  cursor => communityApi.boardFeed(id, sort.value, cursor), FEED_PAGE_SIZE, '圈子帖子加载失败，请重试。',
)

async function loadBoard() {
  if (!id) {
    openError.value = '缺少圈子地址，请从圈子目录进入。'
    return
  }
  opening.value = true
  openError.value = ''
  try {
    board.value = await communityApi.board(id)
  } catch (e) {
    openError.value = communityError(e, '圈子加载失败，请重试。')
  } finally {
    opening.value = false
  }
}

watch([board, sort, () => sessionUser.value?.id], ([current, , owner]) => {
  if (current && owner) void reload()
  else clear()
}, { flush: 'sync' })
onLoad(query => {
  id = routeId(query?.id)
  void loadBoard()
})
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <Status v-if="!board" :loading="opening" :error="openError" @next="loadBoard" />
    <template v-else>
      <view class="community-header forum-card">
        <view class="page-title community-heading" role="heading">{{ board.name }}</view>
        <text v-if="board.description" class="community-copy muted">{{ board.description }}</text>
      </view>
      <view class="community-actions">
        <FollowButton kind="board" :id="board.id" />
        <text v-if="board.type === 'CLUB' || board.defaultCategory === 'ACTIVITY'" class="community-caption">社团活动与私有讨论请前往网站或 App。</text>
        <navigator v-else class="community-link" :url="'/pkg-community/compose?board=' + encodeURIComponent(board.id)">在此发帖</navigator>
      </view>
      <view class="community-section">
        <view class="community-tabs" aria-label="圈子帖子排序">
          <button v-for="tab in tabs" :key="tab.key" class="community-link" :class="{ selected: sort === tab.key }" :aria-pressed="sort === tab.key" @click="sort = tab.key">{{ tab.label }}</button>
        </view>
        <navigator v-if="!sessionUser" class="community-link" url="/pages/me/index" open-type="switchTab">登录后浏览圈子帖子</navigator>
        <template v-else>
          <PostList :posts="items" />
          <Status :loading="loading" :error="error" :more="more" :empty="items.length ? '' : '该分类暂时没有帖子。'" @next="next" />
        </template>
      </view>
    </template>
  </view>
</template>

<style src="./community.css"></style>
