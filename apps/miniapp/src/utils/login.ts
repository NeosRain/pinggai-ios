/** 登录标识格式与文案来自 apps/web/utils/usernamePolicy.ts。 */
const USERNAME_INPUT_RE = /^[A-Za-z0-9_]+$/

const LOGIN_MESSAGES = {
  EMPTY: '请输入用户名或邮箱',
  HAS_SPACE: '登录名不能包含空格',
  TOO_LONG: '登录名过长',
  BAD_EMAIL: '邮箱格式不正确',
  BAD_CHARS: '用户名只能包含字母、数字和下划线',
} as const

export function checkLoginIdentifier(raw: string): string | null {
  const id = raw.trim()
  if (!id) return LOGIN_MESSAGES.EMPTY
  if (/\s/.test(id)) return LOGIN_MESSAGES.HAS_SPACE
  if (id.length > 254) return LOGIN_MESSAGES.TOO_LONG
  if (id.includes('@')) {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id) ? null : LOGIN_MESSAGES.BAD_EMAIL
  }
  return USERNAME_INPUT_RE.test(id) ? null : LOGIN_MESSAGES.BAD_CHARS
}
