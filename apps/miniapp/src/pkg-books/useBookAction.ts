import { ref, watch } from 'vue'
import { bookError, CAMPUS_REQUIRED } from '../api/books'
import { sessionUser } from '../api/client'

export function useBookAction() {
  const busy = ref(false)
  const error = ref('')

  watch(() => sessionUser.value?.id, () => {
    busy.value = false
    error.value = ''
  }, { flush: 'sync' })

  async function run<T>(action: () => Promise<T>, fallback: string, done: (result: T) => void, confirm?: string) {
    const owner = sessionUser.value?.id
    if (!owner || busy.value) return
    busy.value = true
    error.value = ''
    try {
      if (confirm) {
        const result = await uni.showModal({ title: '确认操作', content: confirm })
        if (!result.confirm || sessionUser.value?.id !== owner) return
      }
      const result = await action()
      if (sessionUser.value?.id === owner) done(result)
    } catch (e) {
      if (sessionUser.value?.id === owner) {
        const message = bookError(e, fallback)
        error.value = message === CAMPUS_REQUIRED ? '请到瓶盖校区 App 的「我的 → 校园认证」完成认证后重试。' : message
      }
    } finally {
      if (sessionUser.value?.id === owner) busy.value = false
    }
  }

  return { busy, error, run }
}
