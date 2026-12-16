<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { apiImageUrl, downloadProfileCover, sessionUser } from '../api/client'
import { publicProfileApi, type ProfileBoard, type ProfilePerson, type ProfilePost, type ProfileSection, type PublicProfile } from '../api/public-profile'
import { usePageAppearance } from '../utils/appearance'
import ProfileLink from './ProfileLink.vue'
import Status from './Status.vue'
import { useList } from './useList'
import { routeId } from './text'

const key = ref('')
const pageTheme = usePageAppearance()
const profile = ref<PublicProfile>()
const error = ref('')
const cover = ref('')
const coverError = ref('')
const retry = ref(0)
const section = ref<ProfileSection>('posts')
const title = computed(() => ({ posts: '帖子', 'liked-posts': '获得点赞的帖子', following: '关注的人', followers: '粉丝', 'followed-boards': '关注的圈子' })[section.value])
const items = useList(async (_, page) => {
  const user = profile.value
  if (!user) return { items: [], hasMore: false }
  return publicProfileApi.list(user.id, section.value, page)
}, 20, '列表加载失败')
const posts = computed(() => items.items.value.filter((row): row is ProfilePost => 'body' in row))
const people = computed(() => items.items.value.filter((row): row is ProfilePerson => 'username' in row))
const boards = computed(() => items.items.value.filter((row): row is ProfileBoard => 'name' in row))

onLoad(query => { key.value = routeId(query?.id); if (!key.value) error.value = '用户不存在' })
watch([key, () => sessionUser.value?.id, retry], async ([id], _, onCleanup) => {
  if (!id) return
  let current = true
  let downloaded = ''
  onCleanup(() => {
    current = false
    // #ifdef H5
    if (downloaded.startsWith('blob:')) URL.revokeObjectURL(downloaded)
    // #endif
  })
  profile.value = undefined
  error.value = ''
  cover.value = ''
  coverError.value = ''
  section.value = 'posts'
  try {
    const value = await publicProfileApi.get(id)
    if (!current) return
    profile.value = value
    uni.setNavigationBarTitle({ title: value.displayName })
    if (value.coverUrl) {
      try {
        downloaded = await downloadProfileCover(value.coverUrl)
        if (current) cover.value = downloaded
        // #ifdef H5
        else if (downloaded.startsWith('blob:')) URL.revokeObjectURL(downloaded)
        // #endif
      } catch (e) {
        if (current) coverError.value = e instanceof Error ? e.message : '背景图加载失败'
      }
    }
  } catch (e) {
    if (current) error.value = e instanceof Error ? e.message : '主页加载失败'
  }
})
watch([profile, section], () => {
  if (profile.value) void items.reload()
  else items.clear()
})
</script>

<template>
  <view class="page-content community-page profile-page" :style="pageTheme">
    <Status v-if="!profile" :loading="!error" :error="error" @next="retry++" />
    <template v-else>
      <view class="forum-card profile-card">
        <view class="profile-cover" :style="{ backgroundImage: /^#[\da-f]{6}$/i.test(profile.avatarColor || '') ? `linear-gradient(125deg, ${profile.avatarColor}60, transparent)` : undefined }">
          <image v-if="cover" :src="cover" mode="aspectFill" class="cover-image" />
        </view>
        <view class="profile-content">
          <view class="profile-avatar">
            <image v-if="profile.avatarUrl" :src="apiImageUrl(profile.avatarUrl)" mode="aspectFill" class="cover-image" />
            <text v-else>{{ profile.displayName.slice(0, 1) }}</text>
          </view>
          <view class="page-title profile-name" role="heading">{{ profile.displayName }}</view>
          <view class="community-caption">@{{ profile.username }}</view>
          <view v-if="profile.bio" class="profile-bio">{{ profile.bio }}</view>
          <view class="profile-tags">
            <text v-if="profile.verifiedStudent" class="community-tag">校园认证</text>
            <text v-if="profile.level !== null" class="community-tag">Lv{{ profile.level }}</text>
            <text v-for="tag in profile.profileTags" :key="tag" class="community-tag">{{ tag }}</text>
          </view>
          <view v-if="profile.own" class="community-caption">在 App 或网站编辑个人资料。</view>
          <view v-if="coverError" class="community-caption">{{ coverError }}</view>
          <view class="community-actions profile-stats">
            <button class="community-link" @click="section = 'posts'">{{ profile.stats.posts }} 帖子</button>
            <button v-if="profile.stats.likes !== null" class="community-link" @click="section = 'liked-posts'">{{ profile.stats.likes }} 获赞</button>
            <button v-if="profile.stats.following !== null" class="community-link" @click="section = 'following'">{{ profile.stats.following }} 关注</button>
            <button v-if="profile.stats.followers !== null" class="community-link" @click="section = 'followers'">{{ profile.stats.followers }} 粉丝</button>
          </view>
        </view>
      </view>
      <view class="profile-lists">
        <view class="community-tabs" aria-label="主页页签">
          <button class="community-link" :class="{ selected: section === 'posts' }" :aria-pressed="section === 'posts'" @click="section = 'posts'">帖子</button>
          <button v-if="profile.followedBoardsVisible" class="community-link" :class="{ selected: section === 'followed-boards' }" :aria-pressed="section === 'followed-boards'" @click="section = 'followed-boards'">关注的圈子</button>
        </view>
        <view v-if="section !== 'posts' && section !== 'followed-boards'" class="list-title" role="heading">{{ title }}</view>
        <navigator v-for="post in posts" :key="post.id" :url="'/pkg-community/post?id=' + encodeURIComponent(post.id)" class="forum-card profile-row">
          <view class="profile-row-title">{{ post.title || '无标题帖子' }}</view>
          <text class="community-caption profile-excerpt">{{ post.body.replace(/!\[[^\]]*\]\([^)]+\)/g, '〔图片〕') }}</text>
          <view v-if="post.likes !== null" class="community-caption">{{ post.likes }} 赞</view>
        </navigator>
        <view v-for="person in people" :key="person.id" class="forum-card profile-row"><ProfileLink :author="person" /> <text class="community-caption">@{{ person.username }}</text></view>
        <navigator v-for="board in boards" :key="board.id" :url="'/pkg-community/board?id=' + encodeURIComponent(board.id)" class="forum-card profile-row profile-row-title">{{ board.name }}</navigator>
        <Status :loading="items.loading.value" :error="items.error.value" :empty="!items.items.value.length ? '暂无内容' : ''" :more="items.more.value" @next="items.next()" />
      </view>
    </template>
  </view>
</template>

<style>
@import './community.css';
.profile-page .profile-card { overflow: hidden; padding: 0; }
.profile-cover { position: relative; width: 100%; aspect-ratio: 3 / 1; border-bottom: var(--tl-hairline) solid var(--tl-line); background: linear-gradient(125deg, var(--tl-control), var(--tl-surface)); }
.cover-image { width: 100%; height: 100%; display: block; }
.profile-content { padding: var(--tl-space-4); }
.profile-avatar { position: relative; display: grid; place-items: center; width: 74px; height: 74px; margin-top: -52px; overflow: hidden; border: 4px solid var(--tl-surface); border-radius: 50%; background: var(--tl-control); color: var(--tl-accent-text); font-size: 24px; font-weight: 600; }
.profile-name { margin-top: var(--tl-space-2); }
.profile-bio { white-space: pre-wrap; overflow-wrap: anywhere; margin-top: var(--tl-space-2); }
.profile-tags { display: flex; flex-wrap: wrap; gap: var(--tl-space-1); margin: var(--tl-space-2) 0; }
.profile-tags .community-tag { padding: var(--tl-space-1) var(--tl-space-2); border-radius: var(--tl-radius-button); background: var(--tl-control); }
.profile-stats { margin-top: var(--tl-space-3); padding-top: var(--tl-space-2); border-top: var(--tl-hairline) solid var(--tl-line); }
.profile-page .profile-stats .community-link { min-height: var(--tl-touch); border-radius: var(--tl-radius-button); background: var(--tl-control); }
.profile-lists { margin-top: var(--tl-space-4); }
.list-title, .profile-row-title { font-weight: 600; color: var(--tl-fg); }
.list-title { margin-bottom: var(--tl-space-2); }
.profile-row + .profile-row { margin-top: var(--tl-space-2); }
.profile-excerpt { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
</style>
