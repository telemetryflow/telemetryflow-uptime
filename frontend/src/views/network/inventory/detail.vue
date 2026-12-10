<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { NSpace, useMessage } from 'naive-ui'
import {
  TfoPageHeader, TfoIcon, TfoEmptyState, TfoCard,
  TfoKeyValueColor, TfoLabels, TfoHistoryTimelineEvents, TfoRawJsonSection, TfoButton,
} from '@/platform'
import { NetworkStatusBadge, NetworkDeviceTypeTag, NetworkProtocolTag, NetworkVendorBadge } from '@/views/network/shared'
import { useNetDeviceDetail } from './useNetDeviceDetail'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const message = useMessage()

const id = route.params.id as string
const {
  device, loading, testing,
  identityItems, connectionItems, placementItems, labelMap, events,
  runReachabilityTest, deregister,
} = useNetDeviceDetail(id)

const rawJsonData = computed<Record<string, unknown>>(
  () => (device.value ?? {}) as unknown as Record<string, unknown>,
)

async function handleTestReachability() {
  const res = await runReachabilityTest()
  if (res.reachable) message.success(t('network.inventory.messages.reachable', { n: res.latencyMs }))
  else message.error(t('network.inventory.messages.notReachable'))
}

async function handleDeregister() {
  if (!(await deregister())) return
  message.success(t('network.inventory.messages.deregistered'))
  router.push('/network/inventory')
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="device?.displayName || device?.name || t('network.inventory.detail.title')"
      :subtitle="device ? `${device.vendor} ${device.model || ''} · ${device.ipAddress}` : t('network.inventory.detail.subtitle')"
      icon="carbon:network-3"
    >
      <template #actions>
        <NSpace>
          <TfoButton variant="secondary" @click="router.push('/network/inventory')">
            <template #icon-left><TfoIcon icon="carbon:arrow-left" /></template>
            {{ t('common.back') }}
          </TfoButton>
          <TfoButton variant="secondary" :disabled="testing" @click="handleTestReachability">
            <template #icon-left><TfoIcon icon="carbon:wifi" /></template>
            {{ t('network.inventory.actions.testReachability') }}
          </TfoButton>
          <TfoButton variant="secondary" @click="router.push(`/network/inventory/add?edit=${id}`)">
            <template #icon-left><TfoIcon icon="carbon:edit" /></template>
            {{ t('network.inventory.actions.edit') }}
          </TfoButton>
          <TfoButton variant="danger" @click="handleDeregister">
            <template #icon-left><TfoIcon icon="carbon:trash-can" /></template>
            {{ t('network.inventory.actions.deregister') }}
          </TfoButton>
        </NSpace>
      </template>
    </TfoPageHeader>

    <template v-if="device">
      <TfoCard :title="t('network.inventory.detail.overview')" icon="carbon:information">
        <NSpace align="center">
          <NetworkStatusBadge :status="device.status" size="medium" />
          <NetworkDeviceTypeTag :type="device.type" size="medium" />
          <NetworkVendorBadge :vendor="device.vendor" />
          <NetworkProtocolTag :protocol="device.connectionProtocol" />
        </NSpace>
      </TfoCard>

      <div class="grid grid--3">
        <TfoKeyValueColor :title="t('network.inventory.detail.identity')" icon="carbon:barcode" :rows="identityItems" />
        <TfoKeyValueColor :title="t('network.inventory.detail.connection')" icon="carbon:connect" :rows="connectionItems" />
        <TfoKeyValueColor :title="t('network.inventory.detail.placement')" icon="carbon:location" :rows="placementItems" />
      </div>

      <div class="grid grid--2">
        <TfoCard :title="t('network.inventory.detail.tags')" icon="carbon:tag">
          <TfoLabels :labels="labelMap" :title="t('network.inventory.detail.deviceTags')" :empty-text="t('network.inventory.detail.noTags')" />
        </TfoCard>
        <TfoHistoryTimelineEvents :events="events" />
      </div>

      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('network.inventory.detail.rawJson')"
        :title="t('network.inventory.detail.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <TfoEmptyState
      v-else-if="!loading"
      icon="carbon:network-3"
      :title="t('network.inventory.detail.notFoundTitle')"
      :description="t('network.inventory.detail.notFoundDescription')"
    />
  </div>
</template>
