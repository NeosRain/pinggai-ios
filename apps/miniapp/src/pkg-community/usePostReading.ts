import { watch } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { ApiError, sessionUser } from '../api/client'
import { communityApi } from '../api/community'

export function usePostReading(postId: () => string | undefined) {
  let shown = false
  let syncVisibility = () => {}
  onShow(() => { shown = true; syncVisibility() })
  onHide(() => { shown = false; syncVisibility() })
  onUnload(() => { shown = false; syncVisibility() })

  watch([postId, () => sessionUser.value?.id], ([id, owner], _, onCleanup) => {
    if (!id || !owner) return
    const readingId = id
    let started: number | undefined
    let elapsed = 0
    let sent = 0
    let queue: Promise<number | undefined> = Promise.resolve(undefined)

    function flush() {
      if (started !== undefined) {
        const now = Date.now()
        elapsed += Math.max(0, now - started)
        started = now
      }
      const seconds = Math.floor(elapsed / 1000)
      queue = queue.then(async base => {
        if (sessionUser.value?.id !== owner) return base
        try {
          base ??= (await communityApi.read(readingId, 0)).seconds
          const total = Math.min(1800, base + seconds)
          if (sessionUser.value?.id === owner && total > Math.max(base, sent)) {
            sent = (await communityApi.read(readingId, total)).seconds
          }
        } catch (e) {
          const reason = e instanceof ApiError ? `HTTP ${e.status}` : (e instanceof Error ? e.name : typeof e)
          console.warn(`阅读时长上报失败（${reason}），等待下次上报。`)
        }
        return base
      })
    }

    function stop() {
      if (started !== undefined) flush()
      started = undefined
    }

    syncVisibility = () => {
      let visible = shown
      // #ifdef H5
      visible = visible && document.visibilityState === 'visible'
      // #endif
      if (!visible) stop()
      else if (started === undefined) {
        started = Date.now()
        flush()
      }
    }

    const timer = setInterval(() => {
      if (started !== undefined) flush()
    }, 30_000)
    // #ifdef H5
    document.addEventListener('visibilitychange', syncVisibility)
    window.addEventListener('pagehide', stop)
    window.addEventListener('pageshow', syncVisibility)
    // #endif
    syncVisibility()

    onCleanup(() => {
      stop()
      clearInterval(timer)
      // #ifdef H5
      document.removeEventListener('visibilitychange', syncVisibility)
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('pageshow', syncVisibility)
      // #endif
      syncVisibility = () => {}
    })
  }, { immediate: true })
}
