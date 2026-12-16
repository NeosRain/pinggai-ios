/** 续期流程源自 apps/web/composables/useApi.ts，用 uni.request 与 uni 存储适配两端。 */
import { computed, shallowRef } from 'vue'

let apiBase = '/api/v1'
// #ifdef MP-WEIXIN || IOS_SHELL
apiBase = 'https://www.newrain.top/api/v1'
// #endif

const SESSION_KEY = 'taimi_miniapp_session'

interface AuthUser {
  id: string
  username: string
  displayName: string
}

interface AuthSession {
  accessToken: string
  refreshToken: string
  user: AuthUser
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

const session = shallowRef<AuthSession | null>(null)
export const sessionUser = computed(() => session.value?.user ?? null)
let sessionVersion = 0
let refreshInFlight: Promise<void> | null = null

export function initSession() {
  session.value = uni.getStorageSync(SESSION_KEY) || null
}

function saveSession(tokens: AuthSession) {
  const { accessToken, refreshToken, user } = tokens
  const stored = { accessToken, refreshToken, user }
  uni.setStorageSync(SESSION_KEY, stored)
  session.value = stored
}

function clearSession() {
  uni.removeStorageSync(SESSION_KEY)
  sessionVersion++
  refreshInFlight = null
  session.value = null
}

function readMessage(result: unknown, fallback: string): string {
  const message = (result as { message?: string | string[] } | null)?.message
  const messages = Array.isArray(message) ? message : [message]
  return messages.filter(item => item && /[\u3400-\u9fff]/.test(item)).join('；') || fallback
}

function checkResponse<T>(response: UniApp.RequestSuccessCallbackResult): T {
  const { statusCode: status, data } = response
  if (status === 204) return null as T
  if (status >= 200 && status < 300) {
    if (data && typeof data === 'object') return data as T
    throw new ApiError('服务响应异常，请稍后重试', status)
  }
  const fallback = status === 401 ? '登录已失效，请重新登录'
    : status === 429 ? '操作太频繁，请稍后重试'
    : status >= 500 ? '服务暂时不可用，请稍后重试' : '请求失败，请检查后重试'
  throw new ApiError(readMessage(data, fallback), status)
}

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

function raw(path: string, method: RequestMethod, data?: Record<string, unknown>, token?: string) {
  const header: Record<string, string> = {}
  if (data) header['Content-Type'] = 'application/json'
  if (token) header.Authorization = `Bearer ${token}`
  return new Promise<UniApp.RequestSuccessCallbackResult>((resolve, reject) => {
    uni.request({
      url: `${apiBase}${path}`,
      method,
      data,
      header,
      timeout: 15000,
      success: resolve,
      fail: () => reject(new ApiError('网络异常，请检查网络后重试', 0)),
    })
  })
}

function refreshTokens(refreshToken: string, version: number) {
  if (refreshInFlight) return refreshInFlight
  const pending = raw('/auth/refresh', 'POST', { refreshToken }).then(response => {
    // 登出或换号后，先前的续期结果不能写回当前会话。
    if (version !== sessionVersion) return
    if (response.statusCode === 401 || response.statusCode === 403) clearSession()
    saveSession(checkResponse<AuthSession>(response))
  }).finally(() => {
    if (refreshInFlight === pending) refreshInFlight = null
  })
  refreshInFlight = pending
  return pending
}

export async function apiRequest<T>(path: string, method: RequestMethod, data?: Record<string, unknown>): Promise<T> {
  const version = sessionVersion
  const token = session.value?.accessToken
  let response = await raw(path, method, data, token)
  if (response.statusCode === 401 && session.value && version === sessionVersion) {
    // 较晚返回的 401 可以直接用已换好的令牌，避免再轮换一次。
    if (session.value.accessToken === token) await refreshTokens(session.value.refreshToken, version)
    if (session.value && version === sessionVersion) {
      response = await raw(path, method, data, session.value.accessToken)
    }
  }
  return checkResponse<T>(response)
}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path, 'GET')
}

export function apiImageUrl(path: string) {
  return /^https:\/\//.test(path) ? path : apiBase.replace(/\/api\/v1$/, '') + path
}

export async function downloadProfileCover(path: string) {
  const version = sessionVersion
  const token = session.value?.accessToken
  function download(accessToken?: string) {
    return new Promise<UniApp.DownloadSuccessData>((resolve, reject) => {
      uni.downloadFile({ url: apiImageUrl(path), header: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        success: resolve, fail: () => reject(new Error('背景图加载失败')) })
    })
  }
  let response = await download(token)
  if (response.statusCode === 401 && session.value && version === sessionVersion) {
    if (session.value.accessToken === token) await refreshTokens(session.value.refreshToken, version)
    if (session.value && version === sessionVersion) response = await download(session.value.accessToken)
  }
  if (response.statusCode !== 200 || version !== sessionVersion) throw new Error('背景图加载失败')
  return response.tempFilePath
}

export async function login(identifier: string, password: string) {
  const response = await raw('/auth/login', 'POST', { identifier, password })
  if (response.statusCode === 401) {
    throw new ApiError(readMessage(response.data, '用户名或密码错误'), 401)
  }
  saveSession(checkResponse<AuthSession>(response))
  sessionVersion++
  refreshInFlight = null
}

export const passwordResetApi = {
  async captcha() {
    return checkResponse<{ id: string; image: string }>(await raw('/captcha/challenge', 'POST'))
  },
  async requestCode(email: string, captchaId: string, captchaAnswer: string) {
    return checkResponse<{ expiresInSeconds: number; cooldownSeconds: number }>(
      await raw('/auth/password/reset-code', 'POST', { email, captchaId, captchaAnswer }),
    )
  },
  async reset(email: string, code: string, newPassword: string) {
    return checkResponse<{ updated: true }>(await raw('/auth/password/reset', 'POST', { email, code, newPassword }))
  },
}

export async function logout() {
  const current = session.value
  if (!current) return
  const version = sessionVersion
  checkResponse(await raw('/auth/logout', 'POST', { refreshToken: current.refreshToken }))
  if (version === sessionVersion) clearSession()
}
