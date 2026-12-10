<script setup lang="ts">
// TrapDetailDrawer — standard right-side detail panel (TfoDetailPanel shell) for
// a single SNMP trap: severity/ack stat strip, status banner, info KV, raw JSON.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { TfoKeyValueColor, TfoRawJsonSection, TfoIcon, TfoButton } from '@/platform'
import type { ColorKeyValueRow } from '@/platform'
import TfoDetailPanel from '@/platform/components/overlays/TfoDetailPanel.vue'
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue'
import { useLayoutStore } from '@/platform/stores/layout'
import type { NetworkTrap } from '@/api/network-monitoring'

const props = defineProps<{
  show: boolean
  trap: NetworkTrap | null
}>()

const { t } = useI18n()

const emit = defineEmits<{
  'update:show': [value: boolean]
  acknowledge: [id: string]
}>()

const layoutStore = useLayoutStore()
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true })
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit('update:show', false)
  },
)

const SEV_COLOR: Record<string, string> = {
  critical: '#ef4444',
  major: '#ef4444',
  minor: '#f59e0b',
  warning: '#f59e0b',
  info: '#0ea5e9',
}
function sevColor(s?: string): string {
  return SEV_COLOR[s ?? 'info'] ?? '#94a3b8'
}
const bannerClass = computed(() => {
  switch (props.trap?.severity) {
    case 'critical':
    case 'major':
      return 'is-error'
    case 'minor':
    case 'warning':
      return 'is-warn'
    default:
      return 'is-neutral'
  }
})

const items = computed<ColorKeyValueRow[]>(() => {
  const tr = props.trap
  if (!tr) return []
  return [
    { key: t('network.traps.detail.trapName'), value: tr.trapName, icon: 'carbon:event-warning', iconColor: '#f59e0b' },
    { key: t('network.traps.detail.enterpriseOid'), value: tr.enterpriseOid, icon: 'carbon:tag', iconColor: '#8b5cf6', mono: true },
    { key: t('network.shared.fields.device'), value: tr.deviceName, icon: 'carbon:network-3', iconColor: '#3b82f6' },
    { key: t('network.traps.detail.sourceIp'), value: tr.sourceIp, icon: 'carbon:ip', iconColor: '#14b8a6', mono: true },
    { key: t('network.traps.detail.received'), value: tr.timestamp, icon: 'carbon:time', iconColor: '#94a3b8' },
    { key: t('network.traps.detail.occurrences'), value: tr.count, icon: 'carbon:repeat', iconColor: '#6366f1' },
    { key: t('network.traps.detail.message'), value: tr.message, icon: 'carbon:chat', iconColor: '#0ea5e9' },
  ]
})

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.trap ?? {}) as unknown as Record<string, unknown>,
)
</script>

<template>
  <TfoDetailPanel
    :title="trap ? `${trap.trapName} — ${trap.deviceName}` : t('network.traps.detail.title')"
    :subtitle="t('network.traps.detail.subtitle')"
    icon="carbon:event-warning"
  >
    <template v-if="trap" #stats>
      <TfoStatCard
        size="small"
        :label="t('network.traps.detail.severity')"
        :value="trap.severity"
        icon="carbon:warning-alt"
        :value-color="sevColor(trap.severity)"
      />
      <TfoStatCard
        size="small"
        :label="t('network.traps.detail.status')"
        :value="trap.acknowledged ? t('network.traps.detail.acknowledged') : t('network.traps.detail.new')"
        icon="carbon:task-complete"
        :value-color="trap.acknowledged ? '#22c55e' : '#ef4444'"
      />
      <TfoStatCard
        size="small"
        :label="t('network.traps.detail.occurrences')"
        :value="String(trap.count)"
        icon="carbon:repeat"
        value-color="#6366f1"
      />
      <TfoStatCard
        size="small"
        :label="t('network.traps.detail.sourceIp')"
        :value="trap.sourceIp"
        icon="carbon:ip"
        value-color="#14b8a6"
      />
    </template>

    <template v-if="trap">
      <div class="status-banner detail-section" :class="bannerClass">
        <TfoIcon icon="carbon:event-warning" :size="18" />
        <span>{{ trap.message }}</span>
      </div>

      <TfoKeyValueColor
        :title="t('network.traps.detail.info')"
        icon="carbon:information"
        :rows="items"
        class="detail-section"
      />

      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('network.traps.detail.rawJson')"
        :title="t('network.traps.detail.viewRaw')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template v-if="trap" #foot>
      <TfoButton
        v-if="!trap.acknowledged"
        size="sm"
        variant="ghost"
        @click="emit('acknowledge', trap.id)"
      >
        <template #icon-left><TfoIcon icon="carbon:checkmark-outline" :size="16" /></template>
        {{ t('network.traps.detail.acknowledge') }}
      </TfoButton>
      <TfoButton variant="ghost" size="sm" @click="emit('update:show', false)">
        <template #icon-left><TfoIcon icon="carbon:close" :size="16" /></template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped src="@/styles/sfc/views/network/_network-detail-drawer.scss"></style>
