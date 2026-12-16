<script setup lang="ts">
import { ref, watch } from 'vue'
import { communityApi, communityError, type FollowKind } from '../api/community'
import { sessionUser } from '../api/client'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const props = defineProps<{ id: string; kind: FollowKind }>()
const following = ref<boolean>()
const loading = ref(false)
const error = ref('')

async function change(update = false) {
  const owner = sessionUser.value?.id
  if (!owner || loading.value) return
  const { kind, id } = props
  loading.value = true
  error.value = ''
  try {
    const result = update ? await communityApi.setFollow(kind, id, !following.value) : await communityApi.followState(kind, id)
    if (sessionUser.value?.id === owner && props.id === id) following.value = result.following
  } catch (e) {
    if (sessionUser.value?.id === owner && props.id === id) error.value = communityError(e, '关注状态更新失败')
  } finally {
    if (sessionUser.value?.id === owner && props.id === id) loading.value = false
  }
}

watch([() => props.id, () => sessionUser.value?.id], () => {
  following.value = undefined
  loading.value = false
  error.value = ''
  void change()
}, { immediate: true })
</script>

<template>
  <view v-if="sessionUser">
    <button class="action" :disabled="loading" :aria-pressed="following" @click="change(following !== undefined)">
      {{ loading ? '正在更新…' : following === undefined ? '重试读取关注状态' : following ? '已关注' : '关注' }}
    </button>
    <text v-if="error" class="error community-caption" role="alert">{{ error }}</text>
  </view>
  <navigator v-else class="community-link" url="/pages/me/index" open-type="switchTab">登录后关注</navigator>
</template>
