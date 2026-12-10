<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, type SelectOption } from 'naive-ui'
import { TfoFilterSection, TfoIcon, TfoBadge, TfoSelect, TfoTextInput } from '@/platform'

const { t } = useI18n()

defineProps<{
  search: string
  severity: string[]
  status: string[]
  oid: string
  device: string[]
  deviceOptions: SelectOption[]
  resultCount: number
  totalCount: number
}>()

const emit = defineEmits<{
  'update:search': [value: string]
  'update:severity': [value: string[]]
  'update:status': [value: string[]]
  'update:oid': [value: string]
  'update:device': [value: string[]]
  apply: []
  refresh: []
}>()

const severityOptions = computed<SelectOption[]>(() => [
  { label: t('network.traps.severity.critical'), value: 'critical' },
  { label: t('network.traps.severity.major'), value: 'major' },
  { label: t('network.traps.severity.minor'), value: 'minor' },
  { label: t('network.traps.severity.warning'), value: 'warning' },
  { label: t('network.traps.severity.info'), value: 'info' },
])

const statusOptions = computed<SelectOption[]>(() => [
  { label: t('network.traps.status.new'), value: 'new' },
  { label: t('network.traps.status.acknowledged'), value: 'acknowledged' },
])
</script>

<template>
  <TfoFilterSection :title="t('network.traps.filters.title')" icon="filter">
    <template #actions>
      <TfoBadge :variant="resultCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ resultCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton type="primary" size="small" @click="emit('apply')">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="emit('refresh')">
          <template #icon><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </NButton>
      </div>
    </template>
    <div class="filter-row filter-row-5">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
        <TfoTextInput
          :value="search"
          :placeholder="t('network.traps.filters.searchPlaceholder')"
          clearable
          size="small"
          @update:value="emit('update:search', $event)"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:warning-alt" /> {{ t('network.traps.filters.severity') }}</label>
        <TfoSelect
          :value="severity"
          :options="severityOptions"
          multiple
          clearable
          size="small"
          :placeholder="t('network.traps.filters.allSeverities')"
          @update:value="emit('update:severity', $event)"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:checkmark-outline" /> {{ t('network.traps.filters.status') }}</label>
        <TfoSelect
          :value="status"
          :options="statusOptions"
          multiple
          clearable
          size="small"
          :placeholder="t('network.traps.filters.allStatuses')"
          @update:value="emit('update:status', $event)"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:string-text" /> {{ t('network.traps.filters.oid') }}</label>
        <TfoTextInput
          :value="oid"
          :placeholder="t('network.traps.filters.oidPlaceholder')"
          clearable
          size="small"
          @update:value="emit('update:oid', $event)"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:network-3" /> {{ t('network.traps.filters.device') }}</label>
        <TfoSelect
          :value="device"
          :options="deviceOptions"
          multiple
          clearable
          filterable
          size="small"
          :placeholder="t('network.traps.filters.allDevices')"
          @update:value="emit('update:device', $event)"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
