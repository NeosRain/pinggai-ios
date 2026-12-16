import { ref, shallowRef } from 'vue'
import { communityError } from '../api/community'

export function useList<T extends { id: string }>(
  load: (cursor: string | undefined, page: number) => Promise<T[] | { items: T[]; hasMore: boolean }>, pageSize: number, fallback: string,
) {
  const items = shallowRef<T[]>([])
  const loading = ref(false)
  const error = ref('')
  const more = ref(false)
  let generation = 0
  let cursor: string | undefined
  let page = 0

  function clear() {
    generation++
    cursor = undefined
    page = 0
    items.value = []
    loading.value = false
    error.value = ''
    more.value = true
  }

  async function next() {
    if (loading.value || !more.value) return
    const request = generation
    loading.value = true
    error.value = ''
    try {
      const result = await load(cursor, page)
      const batch = Array.isArray(result) ? result : result.items
      if (request !== generation) return
      const known = new Set(items.value.map(item => item.id))
      items.value = [...items.value, ...batch.filter(item => !known.has(item.id))]
      cursor = batch[batch.length - 1]?.id
      page++
      more.value = Array.isArray(result) ? batch.length === pageSize && page <= 500 : result.hasMore
    } catch (e) {
      if (request === generation) error.value = communityError(e, fallback)
    } finally {
      if (request === generation) loading.value = false
    }
  }

  function reload() {
    clear()
    return next()
  }

  return { items, loading, error, more, clear, next, reload }
}
