<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
// #ifdef COMMUNITY
import { onHide } from '@dcloudio/uni-app'
// #endif
import { computed, ref, watch } from 'vue'
import { ApiError, sessionUser } from '../../api/client'
import { syncApi, type CourseDto, type ProfilePayload } from '../../api/profile'
import { usePageAppearance } from '../../utils/appearance'
import ScheduleWeekGrid from '../../components/ScheduleWeekGrid.vue'
import { courseActiveInWeek, currentWeekOf, dateOf } from '../../utils/schedule'
// #ifdef COMMUNITY
import { COMMUNITY_ENABLED } from '../../config/features'

const booksCourse = ref<{ name: string; facts: string[] } | null>(null)
onHide(() => { booksCourse.value = null })

function showBooksCourse(name: string, facts: string[]) {
  booksCourse.value = { name, facts }
}

function openCourseBooks() {
  const course = booksCourse.value
  if (!course) return
  uni.navigateTo({
    url: '/pkg-books/index?course=' + encodeURIComponent(course.name),
    success: () => { booksCourse.value = null },
    fail: () => uni.showToast({ title: '无法打开二手书，请重试', icon: 'none' }),
  })
}
// #endif

const pageTheme = usePageAppearance()

const payload = ref<ProfilePayload | null>(null)
const loading = ref(false)
const error = ref('')
const now = ref(new Date())
const weekOffset = ref(0)
let requestId = 0

const baseWeek = computed(() => currentWeekOf(payload.value?.termStart, now.value))
const week = computed(() => baseWeek.value === null ? null : Math.max(1, baseWeek.value + weekOffset.value))
const today = computed(() => {
  const day = now.value.getDay()
  return weekOffset.value === 0 ? day || 7 : null
})
const dates = computed(() => Array.from({ length: 7 }, (_, i) =>
  dateOf(payload.value?.termStart, week.value, i + 1)))
const days = computed<CourseDto[][]>(() => {
  const days: CourseDto[][] = [[], [], [], [], [], [], []]
  const selected = week.value
  for (const course of payload.value?.courses ?? []) {
    if (selected === null || courseActiveInWeek(course, selected)) days[course.weekday - 1]?.push(course)
  }
  return days
})

watch(() => sessionUser.value?.id, () => {
  requestId++
  payload.value = null
  error.value = ''
  loading.value = false
  weekOffset.value = 0
  // #ifdef COMMUNITY
  booksCourse.value = null
  // #endif
}, { flush: 'sync' })

async function load() {
  if (!sessionUser.value || loading.value) return
  const id = ++requestId
  loading.value = true
  error.value = ''
  try {
    const snapshot = await syncApi.profile()
    if (id === requestId) payload.value = snapshot.payload
  } catch (e) {
    if (id === requestId) error.value = e instanceof ApiError ? e.message : '课表加载失败，请重试'
  } finally {
    if (id === requestId) loading.value = false
  }
}

function goToLogin() {
  uni.switchTab({ url: '/pages/me/index' })
}

onShow(() => {
  now.value = new Date()
  void load()
})
</script>

<template>
  <view class="page-content" :style="pageTheme">
    <view v-if="!sessionUser" class="system-group schedule-state">
      <view class="page-title">登录后查看课表</view>
      <button class="action action-primary" @click="goToLogin">去登录</button>
    </view>
    <view v-else-if="loading" class="system-group schedule-state muted" role="status">正在加载课表…</view>
    <view v-else-if="error" class="system-group schedule-state">
      <text class="error" role="alert">{{ error }}</text>
      <button class="action" @click="load">重试</button>
    </view>
    <view v-else-if="!payload?.courses?.length" class="system-group schedule-state">
      <text>还没有同步课表：在瓶盖校区 App 导入课表后会出现在这里</text>
    </view>

    <template v-else>
      <view class="forum-card week-controls">
        <button class="action week-arrow" aria-label="上一周" :disabled="week === null || week <= 1"
          @click="weekOffset--">‹</button>
        <view class="week-heading">
          <text class="page-title">第 {{ week ?? 1 }} 周</text>
          <text v-if="dates[0]" class="muted week-range">{{ dates[0] }}–{{ dates[6] }}</text>
        </view>
        <button class="action week-arrow" aria-label="下一周" :disabled="week === null"
          @click="weekOffset++">›</button>
      </view>
      <button v-if="weekOffset !== 0" class="action current-week" @click="weekOffset = 0">回到本周</button>
      <view v-if="week === null" class="muted schedule-hint">学期尚未开始或未设置开始日期，暂按第 1 周显示全部课程。</view>
      <!-- #ifdef COMMUNITY -->
      <ScheduleWeekGrid :days="days" :today="today" :dates="dates" :custom-detail="COMMUNITY_ENABLED"
        @course-detail="showBooksCourse" />
      <view v-if="booksCourse" class="course-detail-backdrop" @click="booksCourse = null">
        <view class="course-detail-panel" role="dialog" aria-label="课程详情" @click.stop>
          <text class="page-title" role="heading">{{ booksCourse.name }}</text>
          <text v-for="fact in booksCourse.facts" :key="fact" class="muted">{{ fact }}</text>
          <button class="action action-primary" @click="openCourseBooks">这门课的二手书</button>
          <button class="action" @click="booksCourse = null">关闭</button>
        </view>
      </view>
      <!-- #endif -->
      <!-- #ifndef COMMUNITY -->
      <ScheduleWeekGrid :days="days" :today="today" :dates="dates" />
      <!-- #endif -->
    </template>
  </view>
</template>

<style scoped>
.schedule-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--tl-space-4);
  padding: var(--tl-space-6) var(--tl-space-4);
  text-align: center;
}

.week-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--tl-space-3);
  margin-bottom: var(--tl-space-3);
  padding: var(--tl-space-2);
}

.week-heading { display: flex; flex-direction: column; align-items: center; text-align: center; }
.week-range { font-size: 12px; font-variant-numeric: tabular-nums; }
.week-arrow { min-width: var(--tl-touch); padding-block: 0; font-size: 28px; }
.current-week { margin: 0 auto var(--tl-space-3); color: var(--tl-accent-text); }
.schedule-hint { margin: 0 4px 12px; font-size: 13px; }

/* #ifdef COMMUNITY */
.course-detail-backdrop {
  position: fixed;
  z-index: 10;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--tl-space-6);
  background: rgba(0, 0, 0, .45);
}
.course-detail-panel {
  display: flex;
  flex-direction: column;
  gap: var(--tl-space-2);
  box-sizing: border-box;
  width: 100%;
  max-width: 420px;
  max-height: 80vh;
  overflow: auto;
  padding: var(--tl-space-4);
  border-radius: var(--tl-radius-group);
  background: var(--tl-surface);
  box-shadow: var(--tl-shadow);
  overflow-wrap: anywhere;
}
/* #endif */
</style>
