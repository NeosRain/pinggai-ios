/**
 * 周次和课名色相来自 apps/web/composables/useProfile.ts；日期和节次格式来自
 * apps/web/pages/schedule.vue；周次文案来自 apps/web/components/ScheduleWeekGrid.vue。
 * 冲突排布来自 apps/web/utils/schedule.ts，作息表来自 apps/web/composables/useApi.ts。
 */
import type { CourseDto } from '../api/profile'

export const WEEKDAYS = '一二三四五六日'.split('')

export const PERIOD_SLOTS: { period: number; start: string; end: string }[] = [
  { period: 1, start: '08:00', end: '08:45' },
  { period: 2, start: '08:55', end: '09:40' },
  { period: 3, start: '10:10', end: '10:55' },
  { period: 4, start: '11:05', end: '11:50' },
  { period: 5, start: '13:20', end: '14:05' },
  { period: 6, start: '14:15', end: '15:00' },
  { period: 7, start: '15:20', end: '16:05' },
  { period: 8, start: '16:15', end: '17:00' },
  { period: 9, start: '17:30', end: '18:15' },
  { period: 10, start: '18:25', end: '19:10' },
]

export function currentWeekOf(termStart: string | null | undefined, now = new Date()): number | null {
  if (!termStart) return null
  const start = new Date(termStart + 'T00:00:00')
  if (Number.isNaN(start.getTime())) return null
  const days = Math.floor((now.getTime() - start.getTime()) / 86_400_000)
  if (days < 0) return null
  return Math.floor(days / 7) + 1
}

export function courseActiveInWeek(
  c: { weeks?: number[] | null; startWeek: number; endWeek: number },
  week: number,
): boolean {
  if (c.weeks && c.weeks.length > 0) return c.weeks.includes(week)
  return week >= c.startWeek && week <= c.endWeek
}

export function dateOf(termStart: string | null | undefined, week: number | null, col: number): string {
  if (!termStart) return ''
  const start = new Date(termStart + 'T00:00:00')
  if (Number.isNaN(start.getTime())) return ''
  const base = week ?? 1
  const t = start.getTime() + ((base - 1) * 7 + (col - 1)) * 86_400_000
  const d = new Date(t)
  return d.getMonth() + 1 + '/' + d.getDate()
}

export function periodTime(start: number, end: number): string {
  const s = PERIOD_SLOTS.find((p) => p.period === start)
  const e = PERIOD_SLOTS.find((p) => p.period === end)
  if (!s || !e) return `${start}-${end} 节`
  return `${s.start}–${e.end}`
}

export function weeksLabel(c: CourseDto) {
  return c.weeks?.length ? `第 ${[...c.weeks].sort((a, b) => a - b).join('、')} 周`
    : `第 ${c.startWeek}–${c.endWeek} 周`
}

export function courseHue(name: string): number {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return (h % 8) * 45
}

interface CourseGroup {
  start: number
  end: number
  courses: CourseDto[]
}

function groupDayCourses(courses: CourseDto[]): CourseGroup[] {
  const sorted = [...courses].sort((a, b) => a.startPeriod - b.startPeriod
    || a.endPeriod - b.endPeriod || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  const groups: CourseGroup[] = []
  for (const course of sorted) {
    const previous = groups[groups.length - 1]
    if (previous && course.startPeriod <= previous.end) {
      previous.end = Math.max(previous.end, course.endPeriod)
      previous.courses.push(course)
    } else {
      groups.push({ start: course.startPeriod, end: course.endPeriod, courses: [course] })
    }
  }
  return groups
}

export function layoutDayCourses(courses: CourseDto[]) {
  return groupDayCourses(courses).map(group => {
    const ends: number[] = []
    const items = group.courses.map(course => {
      let lane = ends.findIndex(end => end < course.startPeriod)
      if (lane < 0) lane = ends.length
      ends[lane] = course.endPeriod
      return { course, lane }
    })
    return { ...group, items, lanes: ends.length }
  })
}
