<script setup lang="ts">
import { computed, ref, shallowRef, watch, onMounted, onUnmounted } from 'vue'
import {
  journal,
  type LogState,
  progress,
  answerText,
  grade,
  typeNames,
  type CoursePack,
} from '../utils/courseBank'
import { onLoad } from '@dcloudio/uni-app'
import { localBucket, courseBanksApi, practiceApi } from '../api/course-banks'
import { ApiError } from '../api/client'
import { usePageAppearance } from '../utils/appearance'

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

const bankId = ref('')
const title = ref('')
onLoad((params) => {
  bankId.value = params?.id || ''
  title.value = params?.title || '课程题库'
  try {
    title.value = decodeURIComponent(title.value)
  } catch (e) {
    // H5 已经解码过，标题自带 % 时再解码会报错，直接用原文。
    if (!(e instanceof URIError)) throw e
  }
  reload()
})

const pack = shallowRef<CoursePack>()
const index = ref(0)
const panel = ref(false)
const selected = ref<number[]>([])
const inputs = ref<string[]>([])
const draft = ref('')
const revealed = ref(false)
const result = ref<ReturnType<typeof grade>>()
const saveError = ref('')
const ratings = ['不会', '模糊', '会了']
const questions = computed(() => pack.value?.questions || [])
const question = computed(() => questions.value[index.value])
const material = computed(() => pack.value?.materials?.find((item) => item.id === question.value?.materialId))
const history = computed(() => progress(records.value.events, bankId.value))
const sections = computed(() => {
  const items = questions.value.map((q, i) => ({ i, type: q.type, attempt: history.value.done.get(q.id) }))
  return Object.entries(typeNames)
    .map(([key, name]) => ({
      name,
      items: items.filter((item) => item.type === key),
    }))
    .filter((section) => section.items.length)
})
const subjective = computed(() => ['short', 'essay', 'open'].includes(question.value?.type || ''))
const ready = computed(() =>
  question.value?.blanks ? inputs.value.every((input) => input.trim()) : selected.value.length > 0,
)
const choices = computed(() =>
  question.value?.type === 'judge'
    ? ['错', '对']
    : question.value?.options?.map((text, i) => String.fromCharCode(65 + i) + '. ' + text) || [],
)

async function reload() {
  const current = (log = openLog())
  signedIn.value = current.active()
  records.value = { events: [], pending: [], cursor: 0 }
  pack.value = undefined
  panel.value = false
  problem.value = syncError.value = ''
  if (!signedIn.value) return
  try {
    refreshRecords(current)
    const [data] = await Promise.all([courseBanksApi.download(bankId.value), sync()])
    if (current !== log || !current.active()) return
    pack.value = data
    const last = history.value.last
    jump(
      Math.max(
        0,
        data.questions.findIndex((q) => q.id === last?.questionId),
      ),
    )
  } catch (e) {
    if (current === log) problem.value = message(e)
  }
}

function jump(i: number) {
  if (i < 0 || i >= questions.value.length) return
  index.value = i
  panel.value = revealed.value = false
  selected.value = []
  inputs.value = question.value?.blanks?.map(() => '') || []
  draft.value = saveError.value = ''
  result.value = undefined
  uni.pageScrollTo({ scrollTop: 0, duration: 0 })
}

function select(i: number) {
  if (question.value?.type !== 'multi') selected.value = [i]
  else if (selected.value.includes(i)) selected.value = selected.value.filter((n) => n !== i)
  else selected.value.push(i)
}

// 仅作幂等事件标识。微信和旧版 iOS 都没有 randomUUID。
function eventId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const n = Math.floor(Math.random() * 16)
    return (ch === 'x' ? n : (n & 3) | 8).toString(16)
  })
}

function submit(rating?: number) {
  const q = question.value!
  if (result.value || !log.active()) return
  const answer = grade(q, rating === undefined ? selected.value : [rating], inputs.value)
  try {
    log.save({
      id: eventId(),
      questionId: q.id,
      questionKey: bankId.value + ':' + q.id,
      materialId: bankId.value,
      materialTitle: title.value,
      answeredAt: Date.now(),
      ...answer,
    })
    saveError.value = ''
    result.value = answer
    refreshRecords(log)
    void sync(false)
  } catch (e) {
    saveError.value = '作答未保存：' + message(e)
  }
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
    <view v-if="signedIn && !problem && !question" class="hint">正在加载题库…</view>
    <template v-if="question">
      <view class="row">
        <text class="name">{{ title }}</text>
        <button class="link" @click="panel = true">{{ index + 1 }} / {{ questions.length }}</button>
      </view>
      <view class="hint"
        >{{ typeNames[question.type] }}题 · 已做 {{ history.done.size }} / {{ questions.length }}</view
      >
      <view v-if="material" class="paper prose">{{ material.content }}</view>
      <view class="paper">
        <view class="name prose">{{ question.prompt }}</view>
        <button
          v-for="(choice, i) in choices"
          :key="i"
          class="choice prose"
          :class="{ picked: selected.includes(i) }"
          :disabled="!!result"
          @click="select(i)"
        >
          {{ selected.includes(i) ? '✓ ' : '' }}{{ choice }}
        </button>
        <input
          v-for="(_, i) in question.blanks"
          :key="'blank' + i"
          v-model="inputs[i]"
          class="blank"
          :disabled="!!result"
          :placeholder="'第 ' + (i + 1) + ' 空'"
        />
        <template v-if="subjective">
          <textarea v-model="draft" :disabled="revealed" placeholder="写下你的答案…" :maxlength="-1" />
          <button v-if="!revealed" class="primary" :disabled="!draft.trim()" @click="revealed = true">
            看参考答案
          </button>
        </template>
        <button v-else-if="!result" class="primary" :disabled="!ready" @click="submit()">提交答案</button>
        <view v-if="result || revealed" class="feedback">
          <view v-if="result" class="name" :class="result.correct ? 'right' : 'wrong'">
            {{ subjective ? '自评 · ' + ratings[result.chosen] : result.correct ? '回答正确' : '回答错误' }}
          </view>
          <view class="prose">{{ subjective ? '参考答案' : '正确答案' }}　{{ answerText(question) }}</view>
          <view v-for="(point, i) in question.points" :key="i" class="prose">得分点 {{ i + 1 }}　{{ point }}</view>
          <view v-if="question.explanation" class="hint prose">解析　{{ question.explanation }}</view>
          <view v-if="!result" class="row">
            自评
            <button v-for="(label, i) in ratings" :key="i" class="link" @click="submit(i)">{{ label }}</button>
          </view>
          <button v-else class="link" @click="jump(index)">再做一次</button>
        </view>
        <view v-if="saveError" class="wrong">{{ saveError }}</view>
      </view>
      <view class="row toolbar">
        <button :disabled="index === 0" @click="jump(index - 1)">上一题</button>
        <button class="link" @click="panel = true">题目列表</button>
        <button :disabled="index === questions.length - 1" @click="jump(index + 1)">下一题</button>
      </view>
      <view v-if="panel" class="mask" @click="panel = false">
        <view class="sheet" @click.stop>
          <view class="row name">题目列表<button class="link" @click="panel = false">关闭</button></view>
          <view class="hint">✓ 做对　× 做错　· 未做</view>
          <scroll-view scroll-y class="scroll">
            <view v-for="section in sections" :key="section.name">
              <view class="heading">{{ section.name }}</view>
              <button
                v-for="item in section.items"
                :key="item.i"
                class="number"
                :class="{
                  picked: item.i === index,
                  right: item.attempt?.correct,
                  wrong: item.attempt?.correct === false,
                }"
                @click="jump(item.i)"
              >
                {{ item.i + 1 }} {{ item.attempt ? (item.attempt.correct ? '✓' : '×') : '·' }}
              </button>
            </view>
          </scroll-view>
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
.school {
  max-width: 800px;
  margin: auto;
  padding-bottom: calc(96px + env(safe-area-inset-bottom));
}
.school .prose {
  white-space: pre-wrap;
  line-height: 1.8;
}
.school .choice,
.school .blank,
.school textarea {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: auto;
  padding: 12px;
  background: var(--tl-control);
  color: var(--tl-fg);
  text-align: left;
  margin: 12px 0;
  border-radius: 12px;
}
.school textarea {
  min-height: 160px;
}
.school .primary {
  width: 100%;
  margin-top: 16px;
}
.school .primary[disabled] {
  background: var(--tl-control);
}
.feedback {
  border-top: 1px solid var(--tl-line);
  padding-top: 12px;
  margin-top: 16px;
}
.school .right {
  color: var(--tl-accent-text);
}
.school .wrong {
  color: var(--tl-danger);
}
.school .number {
  display: inline-block;
  min-width: 54px;
  padding: 10px 4px;
  border-radius: 10px;
  background: var(--tl-control);
  margin: 4px;
}
.school .picked {
  box-shadow: inset 0 0 0 2px var(--tl-accent-text);
}
.toolbar,
.sheet {
  background: var(--tl-surface);
  box-sizing: border-box;
  margin: auto;
  max-width: 800px;
  width: 100%;
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  border-radius: 18px 18px 0 0;
}
.toolbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 20;
  border-top: 1px solid var(--tl-line);
}
.school .toolbar button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  flex: 1;
}
.mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: color-mix(in srgb, var(--tl-fg) 30%, transparent);
  display: flex;
  align-items: flex-end;
}
.sheet {
  margin-bottom: 0;
}
.scroll {
  height: 55vh;
  overflow-y: auto;
  overscroll-behavior: contain;
}
</style>
