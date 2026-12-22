<script setup lang="ts">
import { computed, ref, shallowRef, watch, onMounted, onUnmounted } from 'vue'
import {
  journal,
  type LogState,
  progress,
  courseKeyOf,
  scheduledBanks,
  courseSummary,
  bankCards,
  resumeBank,
  type CourseRow,
  type SchoolBank,
} from '../utils/courseBank'
import { onShow } from '@dcloudio/uni-app'
import { localBucket, courseBanksApi, practiceApi } from '../api/course-banks'
import { ApiError } from '../api/client'
import { usePageAppearance } from '../utils/appearance'
import { syncApi } from '../api/profile'

const pageTheme = usePageAppearance()
const openLog = () =>
  journal(
    localBucket,
    (key) => uni.getStorageSync(key),
    (key, value) => uni.setStorageSync(key, value),
  )

let log: ReturnType<typeof openLog>
const signedIn = ref(false)
const records = shallowRef<LogState>({ events: [], pending: [], cursor: 0 })
const problem = ref('')
const syncError = ref('')
function message(e: unknown) {
  if (e instanceof ApiError && e.status === 403) return '请先绑定学校'
  return e instanceof Error ? e.message : '加载失败，请重试'
}
function refreshRecords(current: typeof log) {
  if (current !== log || !current.active()) return
  try {
    records.value = current.read()
  } catch (e) {
    syncError.value = '本机进度读取失败：' + message(e)
  }
}
async function sync(pull = true) {
  const current = log
  if (!current?.active()) return
  syncError.value = ''
  try {
    await current.push(practiceApi.pushEvents)
    if (pull) await current.pull(practiceApi.changes)
  } catch (e) {
    if (current === log && current.active()) syncError.value = message(e)
  } finally {
    refreshRecords(current)
  }
}
function reconnect(event: { isConnected: boolean }) {
  if (event.isConnected) void sync()
}
onMounted(() => uni.onNetworkStatusChange(reconnect))
onUnmounted(() => uni.offNetworkStatusChange(reconnect))
watch(localBucket, reload, { flush: 'sync' })

onShow(reload)
const busy = ref(false)
const query = ref('')
const schedule = ref<string[]>([])
const groups = ref<SchoolBank[][]>([])
const rows = ref<CourseRow[]>([])
const options = ref<SchoolBank[]>([])
const expanded = ref('')
const searching = ref(false)
const searchError = ref('')
const cards = computed(() => bankCards(groups.value, records.value.events))
const resume = computed(() => resumeBank(groups.value, records.value.events))
const total = computed(() => cards.value.reduce((sum, c) => sum + c.bank.count, 0))
const others = computed(() => {
  const keys = new Set(cards.value.map((c) => courseKeyOf(c.bank.courseName)))
  return rows.value.filter((r) => query.value || !keys.has(courseKeyOf(r.courseName)))
})
let revision = 0
async function reload() {
  const current = (log = openLog())
  signedIn.value = current.active()
  records.value = { events: [], pending: [], cursor: 0 }
  groups.value = []
  schedule.value = []
  rows.value = []
  options.value = []
  expanded.value = query.value = problem.value = searchError.value = syncError.value = ''
  revision++
  searching.value = false
  busy.value = signedIn.value
  if (!signedIn.value) return
  try {
    refreshRecords(current)
    void sync()
    const [catalog, profileResult] = await Promise.allSettled([courseBanksApi.courses(), syncApi.profile()])
    if (log !== current || !current.active()) return
    if (catalog.status === 'rejected') throw catalog.reason
    rows.value = catalog.value
    if (profileResult.status === 'rejected') throw profileResult.reason

    schedule.value = (profileResult.value.payload?.courses || []).map((c) => c.name)
    const result = await scheduledBanks(schedule.value, rows.value, async (name) => {
      if (!current.active() || current !== log) return []
      return courseBanksApi.list(name)
    })
    if (current !== log || !current.active()) return
    groups.value = result.groups
    problem.value = result.errors.join('；')
  } catch (e) {
    if (current === log) problem.value = message(e)
  } finally {
    if (current === log) busy.value = false
  }
}
async function search() {
  const request = ++revision
  searching.value = true
  expanded.value = searchError.value = ''
  rows.value = []
  try {
    const result = await courseBanksApi.courses(query.value)
    if (request === revision && log.active()) rows.value = result
  } catch (e) {
    if (request === revision) searchError.value = message(e)
  } finally {
    if (request === revision) searching.value = false
  }
}
async function choose(name: string, banks?: SchoolBank[]) {
  if (searching.value) return
  const request = ++revision
  searchError.value = ''
  options.value = []
  expanded.value = expanded.value === name ? '' : name
  if (!expanded.value) return
  try {
    const result = banks || (await courseBanksApi.list(name))
    if (request === revision && log.active()) options.value = result
  } catch (e) {
    if (request === revision) searchError.value = message(e)
  }
}
function start(bank: SchoolBank) {
  if (!log.active() || bank.status !== 'PUBLISHED') return
  uni.navigateTo({
    url: '/pkg-bank/practice?id=' + encodeURIComponent(bank.id) + '&title=' + encodeURIComponent(bank.title),
  })
}
</script>

<template>
  <view class="school page-content" :style="pageTheme">
    <view v-if="!signedIn" class="paper">
      登录后按你的课表列出本校题库
      <navigator open-type="switchTab" url="/pages/me/index" class="link">去登录 ›</navigator>
    </view>
    <view v-if="signedIn && records.pending.length" class="hint">{{ records.pending.length }} 条待同步</view>
    <view v-if="syncError" class="hint">{{ syncError }}</view>
    <view v-if="problem" class="paper">{{ problem }} <button class="link" @click="reload">重试</button></view>
    <view v-if="busy" class="hint">正在匹配课表…</view>
    <template v-else-if="signedIn && (!problem || rows.length || cards.length)">
      <view v-if="schedule.length" class="paper overview">
        <view>
          <view class="name">{{ cards.length ? '你的课表有 ' + cards.length + ' 门课能刷' : '你课表上的课还没有题库' }}</view>
          <view v-if="cards.length" class="hint"
            >共 {{ total }} 题<text v-if="resume"> · {{ resume.courseName }}</text></view
          >
        </view>
        <button v-if="resume" class="primary" @click="start(resume)">继续刷 {{ resume.courseName }}</button>
      </view>
      <view v-else-if="!problem" class="hint">在 App 导入课表后，你的课程会排在前面。</view>
      <view v-if="cards.length" class="heading">我的课程</view>
      <view class="cards">
        <view v-for="card in cards" :key="card.bank.id" class="paper">
          <view class="name">{{ card.bank.courseName }}</view>
          <view class="hint">{{ courseSummary(card.bank) }}</view>
          <view class="row">
            <text class="hint">已做 {{ card.done.size }} / {{ card.bank.count }}</text>
            <button class="link" @click="start(card.bank)">{{ card.last ? '继续' : '开始刷' }} ›</button>
          </view>
          <button v-if="card.banks.length > 1" class="link" @click="choose(card.bank.courseName, card.banks)">
            选择题库 · {{ card.banks.length }} 份
          </button>
          <view v-if="expanded === card.bank.courseName">
            <button
              v-for="b in options"
              :key="b.id"
              class="option"
              :disabled="b.status !== 'PUBLISHED'"
              @click="start(b)"
            >
              {{ b.title }} · {{ b.authorName || '同学分享' }} · {{ b.count }} 题
              <text v-if="b.status === 'REVIEWING'">待审核</text>
              <text v-else>已做 {{ progress(records.events, b.id).done.size }} ›</text>
            </button>
          </view>
        </view>
      </view>
      <view class="heading">{{ schedule.length ? '本校其他课' : '本校课程' }}</view>
      <view class="paper">
        <view class="row">
          <input v-model="query" placeholder="搜索课程名" @confirm="search" />
          <button class="link" @click="search">搜索</button>
        </view>
        <view v-if="searching" class="hint">正在搜索…</view>
        <view v-else-if="searchError" class="hint">{{ searchError }}</view>
        <view v-else-if="!rows.length" class="hint">{{ query ? '没有匹配的课程' : '本校还没有题库' }}</view>
        <view v-for="row in others" :key="row.courseName">
          <button class="option row" @click="choose(row.courseName)">
            <text>{{ row.courseName }}</text><text class="hint">{{ row.count }} 份 ›</text>
          </button>
          <view v-if="expanded === row.courseName">
            <button
              v-for="b in options"
              :key="b.id"
              class="option"
              :disabled="b.status !== 'PUBLISHED'"
              @click="start(b)"
            >
              {{ b.title }} · {{ b.authorName || '同学分享' }} · {{ b.count }} 题
              <text v-if="b.status === 'REVIEWING'">待审核</text>
              <text v-else>已做 {{ progress(records.events, b.id).done.size }} ›</text>
            </button>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.school {
  color: var(--tl-fg);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.school .paper {
  background: var(--tl-surface);
  padding: 18px;
  border-radius: 18px;
  margin-bottom: 12px;
}
.school .row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.school .heading {
  font-size: 18px;
  font-weight: 650;
  margin: 16px 0 10px;
}
.school .name {
  font-size: 17px;
  font-weight: 600;
}
.school .hint {
  color: var(--tl-muted);
  font-size: 14px;
  margin: 4px 0 8px;
}
.school button {
  color: inherit;
  background: transparent;
  padding: 0;
  margin: 0;
  border: 0;
  font-size: 15px;
  line-height: 1.5;
  cursor: pointer;
}
.school button::after {
  border: 0;
}
.school .link {
  display: inline-block;
  color: var(--tl-accent-text);
  font-weight: 600;
  padding: 7px;
}
.school .primary {
  background: var(--tl-accent-action);
  color: var(--tl-accent-fg);
  padding: 11px 20px;
  border-radius: 24px;
  font-weight: 600;
}
.school input,
.school textarea {
  color: inherit;
  background: var(--tl-control);
  padding: 10px;
  border-radius: 10px;
  min-height: 24px;
  flex: 1;
  min-width: 0;
}
.school button[disabled] {
  color: var(--tl-muted);
  cursor: default;
}
.school .option {
  width: 100%;
  border-top: 1px solid var(--tl-line);
  padding: 12px 0;
  text-align: left;
}
.school .overview .name {
  font-size: 21px;
}
@media (min-width: 640px) {
  .overview {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 14px;
  }
}
@media (max-width: 639px) {
  .overview .primary {
    width: 100%;
  }
}
</style>
