/** 课表快照契约源自 apps/web/composables/useApi.ts 与 useProfile.ts。 */
import { apiGet } from './client'

export interface CourseDto {
  id: string
  name: string
  teacher?: string | null
  location?: string | null
  /** 1=周一 … 7=周日 */
  weekday: number
  startPeriod: number
  endPeriod: number
  startWeek: number
  endWeek: number
  /** 具体周次（单双周/跳周），空 = startWeek..endWeek 连续 */
  weeks?: number[] | null
}

export interface ProfilePayload {
  courses?: CourseDto[] | null
  /** 学期开始日期（第 1 周周一），ISO yyyy-MM-dd */
  termStart?: string | null
}

export const syncApi = {
  profile() {
    return apiGet<{ payload: ProfilePayload | null }>('/sync/profile')
  },
}
