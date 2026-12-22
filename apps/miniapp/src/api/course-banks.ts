import { apiGet, apiRequest, sessionUser } from './client'
import type { CourseRow, SchoolBank, CoursePack, CourseAttempt, CourseChanges } from '../utils/courseBank'

export const localBucket = () => (sessionUser.value ? 'u:' + sessionUser.value.id : 'guest')

export const courseBanksApi = {
  courses: (query = '') => apiGet<CourseRow[]>('/question-banks/course/courses?q=' + encodeURIComponent(query)),
  list: (name: string) => apiGet<SchoolBank[]>('/question-banks/course?course=' + encodeURIComponent(name)),
  download: (id: string) => apiGet<CoursePack>('/question-banks/course/' + encodeURIComponent(id) + '/download'),
}

export const practiceApi = {
  changes: (cursor: number) => apiGet<CourseChanges>('/sync/practice/changes?cursor=' + cursor + '&limit=100'),
  pushEvents: (attempts: CourseAttempt[]) =>
    apiRequest('/sync/practice/events', 'POST', {
      clientId: 'miniapp',
      events: attempts.map((payload) => ({ eventId: payload.id, kind: 'attempt', payload })),
    }),
}
