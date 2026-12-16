<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { communityApi, DIRECTORY_PAGE_SIZE } from '../api/community'
import Status from './Status.vue'
import { useList } from './useList'
import { usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const labels = { OFFICIAL: '官方', USER: '成员创建', CLUB: '社团' }
const { items, loading, error, more, next, reload } = useList(communityApi.boards, DIRECTORY_PAGE_SIZE, '圈子目录加载失败，请重试。')
onLoad(() => { void reload() })
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <view v-if="items.length" class="system-group">
      <navigator v-for="board in items" :key="board.id" class="system-row" :url="'/pkg-community/board?id=' + encodeURIComponent(board.id)">
        <view>
          <view class="page-title">{{ board.name }}</view>
          <text class="community-caption">{{ labels[board.type] }}</text>
          <text v-if="board.description" class="community-copy">{{ board.description }}</text>
        </view>
      </navigator>
    </view>
    <Status :loading="loading" :error="error" :more="more" :empty="items.length ? '' : '暂无开放的圈子。'" @next="next" />
  </view>
</template>

<style src="./community.css"></style>
