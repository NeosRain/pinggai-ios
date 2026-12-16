<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ApiError, sessionUser } from '../api/client'
import { communityError } from '../api/community'
import { trustApi, type TrustQuiz } from '../api/trust'
import Status from './Status.vue'
import { dateLabel } from './text'
import { appearance, usePageAppearance } from '../utils/appearance'

const pageTheme = usePageAppearance()

const quiz = shallowRef<TrustQuiz>()
const answers = ref<Record<string, number>>({})
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const answered = computed(() => quiz.value?.questions.every(question => answers.value[question.id] !== undefined))

async function load() {
  const owner = sessionUser.value?.id
  if (!owner || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const snapshot = await trustApi.quiz()
    if (sessionUser.value?.id === owner) quiz.value = snapshot
  } catch (e) {
    if (sessionUser.value?.id === owner) error.value = communityError(e, '小测加载失败，请重试。')
  } finally {
    loading.value = false
  }
}

async function submit() {
  const owner = sessionUser.value?.id
  if (!owner || !answered.value || !quiz.value?.questions.length || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await trustApi.submitQuiz(answers.value)
    if (sessionUser.value?.id !== owner) return
    quiz.value = { ...result, questions: [] }
    answers.value = {}
  } catch (e) {
    if (sessionUser.value?.id !== owner) return
    if (e instanceof ApiError && e.status === 429) await load()
    else error.value = communityError(e, '交卷失败，请重试。')
  } finally {
    if (sessionUser.value?.id === owner) busy.value = false
  }
}

watch(() => sessionUser.value?.id, () => {
  quiz.value = undefined
  answers.value = {}
  busy.value = false
  error.value = ''
})
watch(() => quiz.value?.retryAt, (time, _, onCleanup) => {
  if (!time) return
  const timer = setTimeout(() => { void load() }, Math.max(0, Date.parse(time) - Date.now()) + 1000)
  onCleanup(() => clearTimeout(timer))
})
onShow(load)
</script>

<template>
  <view class="page-content community-page" :style="pageTheme">
    <navigator v-if="!sessionUser" url="/pages/me/index" open-type="switchTab" class="community-link">登录后参加小测</navigator>
    <template v-else>
      <Status v-if="loading || !quiz" :loading="loading" :error="error" @next="load" />
      <template v-if="quiz && !loading">
        <view v-if="quiz.correct !== null" class="community-header forum-card" role="status">
          <view class="page-title">{{ quiz.passed ? '已通过' : '未通过' }}</view>
          <text class="community-copy">上次答对 {{ quiz.correct }} / {{ quiz.questionCount }} 题。</text>
          <text v-if="quiz.retryAt" class="community-caption">北京时间 {{ dateLabel(quiz.retryAt, true) }} 后可重考。</text>
          <button v-if="quiz.retryAt" class="community-link" @click="load">刷新状态</button>
        </view>
        <view v-if="quiz.questions.length" class="community-form">
          <text class="community-caption">共 {{ quiz.questionCount }} 道单选题，答对至少 {{ quiz.requiredCorrect }} 题即可通过。</text>
          <view v-for="(question, index) in quiz.questions" :key="question.id" class="system-group quiz-question">
            <text class="quiz-prompt">{{ index + 1 }}. {{ question.prompt }}</text>
            <radio-group @change="answers[question.id] = Number($event.detail.value)">
              <label v-for="(option, choice) in question.options" :key="choice" class="quiz-choice">
                <radio :value="String(choice)" :checked="answers[question.id] === choice" :disabled="busy" :color="appearance.accentFill" />
                <text>{{ option }}</text>
              </label>
            </radio-group>
          </view>
          <text v-if="error" class="error" role="alert">{{ error }}</text>
          <button class="action action-primary" :disabled="busy || !answered" @click="submit">{{ busy ? '正在交卷…' : '交卷' }}</button>
          <text v-if="!answered" class="community-caption">请答完全部题目。</text>
        </view>
        <Status v-else-if="error" :loading="loading" :error="error" @next="load" />
      </template>
    </template>
  </view>
</template>

<style>
@import './community.css';

.quiz-question { padding: var(--tl-space-3) var(--tl-space-4); }
.quiz-prompt { font-weight: 600; }
.community-form .quiz-choice { display: flex; align-items: center; min-height: 48px; gap: var(--tl-space-2); }
</style>
