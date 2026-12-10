<script setup lang="ts">
import { NetworkSiteFilter } from '@/views/network/shared'

withDefaults(
  defineProps<{
    search: string
    type: string
    status: string
    site: string
    filteredCount?: number
    totalCount?: number
  }>(),
  { filteredCount: 0, totalCount: 0 },
)

const emit = defineEmits<{
  'update:search': [value: string]
  'update:type': [value: string]
  'update:status': [value: string]
  'update:site': [value: string]
  change: []
}>()
</script>

<template>
  <NetworkSiteFilter
    :search="search"
    :type="type"
    :status="status"
    :site="site"
    :filtered-count="filteredCount"
    :total-count="totalCount"
    @update:search="emit('update:search', $event); emit('change')"
    @update:type="emit('update:type', $event); emit('change')"
    @update:status="emit('update:status', $event); emit('change')"
    @update:site="emit('update:site', $event); emit('change')"
    @apply="emit('change')"
    @refresh="emit('change')"
  />
</template>
