<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, type SelectOption } from 'naive-ui'
import { TfoFilterSection, TfoIcon, TfoBadge, TfoSelect, TfoTextInput } from '@/platform'

const { t } = useI18n()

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
  apply: []
  refresh: []
}>()

const typeOptions = computed<SelectOption[]>(() => [
  { label: t('network.shared.filter.allTypes'), value: '' },
  { label: t('network.shared.deviceType.router'), value: 'router' },
  { label: t('network.shared.deviceType.switch'), value: 'switch' },
  { label: t('network.shared.deviceType.firewall'), value: 'firewall' },
  { label: t('network.shared.deviceType.accessPoint'), value: 'access-point' },
  { label: t('network.shared.deviceType.loadBalancer'), value: 'load-balancer' },
  { label: t('network.shared.deviceType.wlc'), value: 'wlc' },
  { label: t('network.shared.deviceType.idsIps'), value: 'ids-ips' },
  { label: t('network.shared.deviceType.vpnGateway'), value: 'vpn-gateway' },
  { label: t('network.shared.deviceType.proxy'), value: 'proxy' },
  { label: t('network.shared.deviceType.networkTap'), value: 'network-tap' },
  { label: t('network.shared.deviceType.otGateway'), value: 'ot-gateway' },
  { label: t('network.shared.deviceType.other'), value: 'other' },
])

const statusOptions = computed<SelectOption[]>(() => [
  { label: t('network.shared.filter.allStatuses'), value: '' },
  { label: t('network.shared.status.online'), value: 'online' },
  { label: t('network.shared.status.offline'), value: 'offline' },
  { label: t('network.shared.status.degraded'), value: 'degraded' },
  { label: t('network.shared.status.maintenance'), value: 'maintenance' },
  { label: t('network.shared.status.unknown'), value: 'unknown' },
])
</script>

<template>
  <TfoFilterSection :title="t('network.shared.searchFilters')" icon="filter">
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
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
    <template #default>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" /> {{ t('common.search') }}
          </label>
          <TfoTextInput
            :value="search"
            :placeholder="t('network.shared.filter.searchPlaceholder')"
            clearable
            class="filter-select"
            @update:value="emit('update:search', $event)"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:network-3" /> {{ t('network.shared.type') }}
          </label>
          <TfoSelect
            :value="type"
            :options="typeOptions"
            :placeholder="t('network.shared.filter.allTypes')"
            clearable
            class="filter-select"
            @update:value="emit('update:type', $event ?? '')"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:checkmark-outline" /> {{ t('network.shared.status') }}
          </label>
          <TfoSelect
            :value="status"
            :options="statusOptions"
            :placeholder="t('network.shared.filter.allStatuses')"
            clearable
            class="filter-select"
            @update:value="emit('update:status', $event ?? '')"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:location" /> {{ t('network.shared.site') }}
          </label>
          <TfoTextInput
            :value="site"
            :placeholder="t('network.shared.filter.sitePlaceholder')"
            clearable
            class="filter-select"
            @update:value="emit('update:site', $event)"
          />
        </div>
      </div>
    </template>
  </TfoFilterSection>
</template>
