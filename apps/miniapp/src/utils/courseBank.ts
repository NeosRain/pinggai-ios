// 小程序与 apps/web/utils/courseBank.ts 同源，规则变更请同步两端。
export const typeNames = {
  single: '单选',
  multi: '多选',
  judge: '判断',
  blank: '填空',
  short: '简答',
  essay: '论述',
  open: '开放',
}
export interface CourseQuestion {
  id: string
  prompt: string
  type: keyof typeof typeNames
  materialId?: string
  options?: string[]
  choices?: readonly number[]
  judge?: boolean
  blanks?: string[][]
  reference?: string
  points?: string[]
  explanation?: string
}
export interface CoursePack {
  materials: { id: string; content: string }[]
  questions: CourseQuestion[]
}
export interface SchoolBank {
  id: string
  title: string
  courseName: string
  count: number
  typeCounts: Record<string, number>
  status: string
  authorName?: string
}
export interface CourseRow {
  courseName: string
  count: number
}

export function courseKeyOf(name: string) {
  return name
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\s/g, '')
    .toLowerCase()
}
export function groupCourses(schedule: string[], available: string[]) {
  const keys = new Set(schedule.map(courseKeyOf))
  const mine: string[] = [],
    other: string[] = []
  for (const name of available) (keys.has(courseKeyOf(name)) ? mine : other).push(name)
  return { mine, other }
}

function normalize(text: string) {
  return text.normalize('NFKC').trim()
}
export function grade(q: Omit<CourseQuestion, 'id' | 'prompt'>, selected: number[], inputs: string[] = []) {
  const chosen = selected[0]!
  if (q.choices) {
    const correct = q.choices.length === selected.length && q.choices.every((i) => selected.includes(i))
    if (q.type === 'single') return { chosen, correct }
    return {
      correct,
      chosen: selected.some((i) => i > 30) ? -1 : selected.reduce((bits, i) => bits | (1 << i), 0),
    }
  }
  if (q.blanks)
    return {
      chosen: -1,
      correct:
        q.blanks.length === inputs.length &&
        q.blanks.every((group, i) => group.some((a) => normalize(a) === normalize(inputs[i]!))),
    }
  return { chosen, correct: q.type === 'judge' ? q.judge === (chosen === 1) : chosen === 2 }
}

export interface CourseAttempt {
  id: string
  questionId: string
  questionKey: string
  materialId: string
  materialTitle: string
  answeredAt: number
  chosen: number
  correct: boolean
}
export function progress(events: CourseAttempt[], bank: string) {
  const done = new Map<string, CourseAttempt>()
  let last: CourseAttempt | undefined
  for (const a of events) {
    if (a.materialId !== bank) continue
    const old = done.get(a.questionId)
    if (!old || a.answeredAt >= old.answeredAt) done.set(a.questionId, a)
    if (!last || a.answeredAt >= last.answeredAt) last = a
  }
  return { done, last }
}

export interface CourseChanges {
  items: { seq: number; eventId: string; kind: string; payload: Partial<CourseAttempt>; deletedAt: string | null }[]
  nextCursor: number
  hasMore: boolean
}
export interface LogState {
  events: CourseAttempt[]
  pending: string[]
  cursor: number
}

// 每次网络返回后重读，保留等待期间新写入的作答。游标和整页数据一次落盘。
export function journal(
  bucket: () => string,
  get: (key: string) => string | null | undefined,
  set: (key: string, value: string) => void,
) {
  const owner = bucket()
  const key = 'course-practice:' + owner
  const active = () => owner !== 'guest' && owner === bucket()
  function read(): LogState {
    const raw = active() && get(key)
    return raw ? JSON.parse(raw) : { events: [], pending: [], cursor: 0 }
  }
  function write(state: LogState) {
    if (!active()) throw Error('登录账号已变更')
    set(key, JSON.stringify(state))
  }
  function save(a: CourseAttempt) {
    const state = read()
    state.events.push(a)
    state.pending.push(a.id)
    write(state)
  }
  async function drain(send: (batch: CourseAttempt[]) => Promise<unknown>) {
    while (active()) {
      const state = read()
      const ids = new Set(state.pending.slice(0, 200))
      if (!ids.size) return
      await send(state.events.filter((a) => ids.has(a.id)))
      if (!active()) return
      const current = read()
      current.pending = current.pending.filter((id) => !ids.has(id))
      write(current)
    }
  }
  let upload: Promise<void> | undefined
  function push(send: (batch: CourseAttempt[]) => Promise<unknown>) {
    if (!upload)
      upload = drain(send).finally(() => {
        upload = undefined
      })
    return upload
  }
  async function pull(fetchPage: (cursor: number) => Promise<CourseChanges>) {
    for (let i = 0; active() && i < 50; i++) {
      const cursor = read().cursor
      const page = await fetchPage(cursor)
      if (!active() || !page.items.length || page.nextCursor <= cursor) return
      const state = read()
      if (state.cursor !== cursor) continue
      const events = new Map(state.events.map((a) => [a.id, a]))
      for (const { kind, payload, deletedAt } of page.items) {
        // 墓碑本身有独立 eventId，payload.id 才是被撤回的那次作答。
        const target = payload.id
        if (!target) continue
        if (deletedAt) events.delete(target)
        else if (
          kind === 'attempt' &&
          payload.questionKey === payload.materialId + ':' + payload.questionId &&
          payload.materialId &&
          payload.questionId &&
          typeof payload.answeredAt === 'number' &&
          typeof payload.correct === 'boolean'
        ) {
          events.set(target, payload as CourseAttempt)
        } else continue
        state.pending = state.pending.filter((id) => id !== target)
      }
      write({ ...state, events: [...events.values()], cursor: page.nextCursor })
      if (!page.hasMore) return
    }
  }
  return { active, read, save, push, pull }
}

export function answerText(q: CourseQuestion) {
  if (q.choices) return q.choices.map((i) => String.fromCharCode(65 + i) + '. ' + q.options![i]).join('、')
  if (q.blanks) return q.blanks.map((group) => group.join(' / ')).join('；')
  if (q.type === 'judge') return q.judge ? '对' : '错'
  return q.reference
}

export function courseSummary(bank: SchoolBank) {
  return Object.entries(bank.typeCounts)
    .map(([k, n]) => typeNames[k as keyof typeof typeNames] + ' ' + n)
    .join(' · ')
}

// 目录最多 50 门。达到上限时按课表原名补查，保留服务端推荐顺序。
export async function scheduledBanks(
  schedule: string[],
  rows: CourseRow[],
  list: (name: string) => Promise<SchoolBank[]>,
) {
  const { mine } = groupCourses(
    schedule,
    rows.map((r) => r.courseName),
  )
  const names = new Map(mine.map((name) => [courseKeyOf(name), name]))
  if (rows.length === 50) {
    for (const name of schedule) if (!names.has(courseKeyOf(name))) names.set(courseKeyOf(name), name)
  }
  const queue = [...names.values()]
  const results = new Map<string, SchoolBank[]>()
  const errors: string[] = []
  async function worker() {
    while (queue.length) {
      const name = queue.shift()!
      try {
        const banks = await list(name)
        if (banks.some((b) => b.status === 'PUBLISHED')) results.set(name, banks)
      } catch (e) {
        errors.push(name + '：' + (e instanceof Error ? e.message : '题库加载失败'))
      }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return { groups: [...names.values()].flatMap((name) => (results.has(name) ? [results.get(name)!] : [])), errors }
}

export function bankCards(groups: SchoolBank[][], events: CourseAttempt[]) {
  return groups.map((banks) => {
    const bank = banks.find((b) => b.status === 'PUBLISHED')!
    return { bank, banks, ...progress(events, bank.id) }
  })
}
export function resumeBank(groups: SchoolBank[][], events: CourseAttempt[]) {
  const available = groups.flat().filter((b) => b.status === 'PUBLISHED')
  const ids = new Set(available.map((b) => b.id))
  const last = events.filter((a) => ids.has(a.materialId)).sort((a, b) => b.answeredAt - a.answeredAt)[0]
  return available.find((b) => b.id === last?.materialId) || available[0]
}
