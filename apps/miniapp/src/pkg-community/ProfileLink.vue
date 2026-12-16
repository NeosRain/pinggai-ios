<script setup lang="ts">
import { apiImageUrl } from '../api/client'

defineProps<{ author: { id: string; displayName: string; avatarUrl?: string | null } }>()
</script>

<template>
  <navigator :url="'/pkg-community/profile?id=' + encodeURIComponent(author.id)" class="profile-link" hover-class="none">
    <image v-if="author.avatarUrl" :src="apiImageUrl(author.avatarUrl)" mode="aspectFill" class="profile-link-avatar" />
    <text>{{ author.displayName }}</text>
  </navigator>
</template>

<style scoped>
.profile-link { display: inline-flex; align-items: center; gap: 6px; color: var(--tl-accent-text); min-height: 32px; }
.profile-link-avatar { width: 24px; height: 24px; border-radius: 50%; }
</style>
