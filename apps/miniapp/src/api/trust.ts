import { apiGet, apiRequest } from './client'

export interface TrustCondition {
  key: string
  label: string
  current: number
  required: number
  met: boolean
}

export interface TrustLevel {
  trustLevel: number
  trustName: string
  trustConditions: TrustCondition[]
  muted: boolean
}

export interface TrustQuizStatus {
  passed: boolean
  correct: number | null
  questionCount: number
  requiredCorrect: number
  retryAt: string | null
}

export interface TrustQuiz extends TrustQuizStatus {
  questions: { id: string; prompt: string; options: string[] }[]
}

export const trustApi = {
  level: () => apiGet<TrustLevel>('/me/level'),
  quiz: () => apiGet<TrustQuiz>('/me/level/trust-quiz'),
  submitQuiz: (answers: Record<string, number>) =>
    apiRequest<TrustQuizStatus>('/me/level/trust-quiz', 'POST', { answers }),
}
