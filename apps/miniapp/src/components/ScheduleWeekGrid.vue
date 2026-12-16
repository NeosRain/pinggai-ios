<script setup lang="ts">
import { computed } from 'vue'
import type { CourseDto } from '../api/profile'
import { appearance } from '../utils/appearance'
import { PERIOD_SLOTS, WEEKDAYS, courseHue, layoutDayCourses, periodTime, weeksLabel } from '../utils/schedule'

const props = defineProps<{
  days: CourseDto[][]
  today: number | null
  dates: string[]
  // #ifdef COMMUNITY
  customDetail?: boolean
  // #endif
}>()
// #ifdef COMMUNITY
const emit = defineEmits<{ (event: 'course-detail', name: string, facts: string[]): void }>()
// #endif

const periodCount = computed(() => Math.max(8, ...props.days.flat().map(course => course.endPeriod)))
const periods = computed(() => Array.from({ length: periodCount.value }, (_, index) => ({
  number: index + 1,
  time: PERIOD_SLOTS[index]?.start,
})))

// 每天的总宽相同，重课在该天的列内分道。课程直接放进节次网格，长标题换行时整行一起增高。
const grid = computed(() => {
  const tracks = ['34px']
  let nextColumn = 2
  const days = props.days.map((courses, index) => {
    const groups = layoutDayCourses(courses)
    const lanes = Math.max(1, ...groups.map(group => group.lanes))
    const start = nextColumn
    nextColumn += lanes
    tracks.push(`repeat(${lanes}, minmax(0, ${1 / lanes}fr))`)
    const cards = groups.flatMap(group => group.items.map(({ course, lane }) => ({
      course,
      overlaps: group.lanes > 1,
      style: {
        gridColumn: `${start + Math.floor(lane * lanes / group.lanes)} / ${start + Math.floor((lane + 1) * lanes / group.lanes)}`,
        gridRow: `${course.startPeriod + 1} / ${course.endPeriod + 2}`,
        borderLeftColor: `hsl(${courseHue(course.name)}, 45%, 55%)`,
      },
    })))
    return { index, column: `${start} / span ${lanes}`, cards }
  })
  return { columns: tracks.join(' '), days }
})

function showCourse(course: CourseDto) {
  const weekday = WEEKDAYS[course.weekday - 1]
  const time = periodTime(course.startPeriod, course.endPeriod)
  const periods = `第 ${course.startPeriod}–${course.endPeriod} 节`
  const facts = [
    `地点：${course.location || '未提供'}`,
    `教师：${course.teacher || '未提供'}`,
    `节次：周${weekday} · ${periods}${time.endsWith(' 节') ? '' : ' · ' + time}`,
    `周次：${weeksLabel(course)}`,
  ]
  // #ifdef COMMUNITY
  if (props.customDetail) {
    emit('course-detail', course.name, facts)
    return
  }
  // #endif
  uni.showModal({
    title: '课程详情',
    content: [course.name, ...facts].join('\n'),
    showCancel: false,
    confirmText: '关闭',
    confirmColor: appearance.value.accentText,
    fail: () => uni.showToast({ title: '无法打开课程详情，请重试', icon: 'none' }),
  })
}
</script>

<template>
  <view class="system-group timetable" aria-label="每周课表"
    :style="{ gridTemplateColumns: grid.columns, gridTemplateRows: 'auto repeat(' + periodCount + ', minmax(56px, auto))' }">
    <view class="axis axis-title">节次</view>
    <view v-for="period in periods" :key="period.number" class="axis"
      :style="{ gridColumn: '1', gridRow: String(period.number + 1) }">
      <text class="period-number">{{ period.number }}</text>
      <text v-if="period.time">{{ period.time }}</text>
    </view>

    <template v-for="day in grid.days" :key="day.index">
      <view class="weekday" :class="{ 'is-today': day.index + 1 === today }"
        :style="{ gridColumn: day.column, gridRow: '1' }">
        <text>周{{ WEEKDAYS[day.index] }}</text>
        <text v-if="dates[day.index]" class="date">{{ dates[day.index] }}</text>
      </view>
      <view v-for="period in periods" :key="period.number" class="slot"
        :class="{ 'is-today': day.index + 1 === today }"
        :style="{ gridColumn: day.column, gridRow: String(period.number + 1) }" />
      <button v-for="card in day.cards" :key="card.course.id" class="course"
        :class="{ 'is-overlap': card.overlaps }" :style="card.style"
        :aria-label="card.course.name + '，查看课程详情'" @click="showCourse(card.course)">
        {{ card.course.name }}
      </button>
    </template>
  </view>
</template>

<style scoped>
.timetable {
  display: grid;
  gap: 1px;
  overflow: hidden;
}

.axis, .weekday, .slot {
  min-width: 0;
}

.axis, .weekday {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--tl-muted);
  text-align: center;
}

.axis { gap: 2px; font-size: 9px; font-variant-numeric: tabular-nums; }
.axis-title { grid-column: 1; grid-row: 1; font-size: 10px; }
.period-number { color: var(--tl-fg); font-size: 13px; font-weight: 600; }
.weekday { gap: 2px; padding: 10px 0; background: var(--tl-control); font-size: 12px; font-weight: 600; }
.date { font-size: 10px; font-weight: 400; }
.slot { background: var(--tl-control); opacity: .5; }
.slot.is-today { opacity: 1; }
.weekday.is-today { color: var(--tl-accent-text); }

.course {
  z-index: 1;
  min-width: 0;
  margin: 2px;
  padding: 5px 2px;
  border: var(--tl-hairline) solid var(--tl-line);
  border-left-width: 2px;
  border-radius: var(--tl-radius-label);
  background: var(--tl-bg);
  color: var(--tl-fg);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.45;
  text-align: left;
  white-space: normal;
  word-break: break-all;
}

.course::after { border: 0; }
.course.is-overlap {
  margin: 2px 0;
  padding: 5px 0;
  border-left-width: 1px;
  font-size: 10px;
  text-align: center;
}
.course:active { background: var(--tl-accent-action); color: var(--tl-accent-fg); }
</style>
