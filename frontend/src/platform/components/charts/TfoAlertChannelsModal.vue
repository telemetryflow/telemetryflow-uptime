<script setup lang="ts">
// TfoAlertChannelsModal — reusable "Alert Channels" dialog for any chart panel.
// Encapsulates useGraphAlert (rule + channels + toggle/apply) so a host only
// needs to pass the graph id/title/queries and drive `v-model:show`.
import { ref, computed, watch } from 'vue'
import { NModal, NSwitch, NCheckbox, NCheckboxGroup } from 'naive-ui'
import { Icon } from '@iconify/vue'
import TfoButton from '@/platform/components/buttons/TfoButton.vue'
import { useGraphAlert } from '@/composables/useGraphAlert'
import type { GraphDefaultQuery } from '@/constants/graphs/types'

interface Props {
  /** Controls dialog visibility (v-model:show). */
  show: boolean
  /** Graph/widget id the alert rule is bound to. */
  graphId: string
  /** Human title shown in the dialog header. */
  graphTitle: string
  /** Graph queries captured for the alert rule preview. */
  queries?: GraphDefaultQuery[]
}
const props = withDefaults(defineProps<Props>(), {
  queries: () => [],
})
const emit = defineEmits<{
  'update:show': [value: boolean]
  /** Fires whenever the underlying rule enabled-state changes. */
  'update:enabled': [value: boolean]
}>()

const visible = computed({
  get: () => props.show,
  set: (v) => emit('update:show', v),
})

const {
  alertEnabled,
  hasRule,
  primaryQuery,
  toggleAlert,
  savingAlert,
  alertError,
  channels,
  loadingChannels,
  selectedChannelIds,
  applyChannels,
} = useGraphAlert(props.graphId, props.graphTitle, props.queries)

// Draft selection — seeded from the saved selection each time the modal opens.
const pendingChannelIds = ref<string[]>([])
watch(
  () => props.show,
  (open) => {
    if (open) pendingChannelIds.value = [...selectedChannelIds.value]
  },
)

// Keep the host's toolbar indicator in sync with the real rule state.
watch(alertEnabled, (v) => emit('update:enabled', v), { immediate: true })

async function confirmAlertChannels() {
  const ok = await applyChannels(pendingChannelIds.value)
  if (ok) visible.value = false
  // On failure the modal stays open; alertError is shown in the footer.
}

function channelIcon(type: string): string {
  if (type === 'email') return 'carbon:email'
  if (type === 'slack') return 'carbon:logo-slack'
  return 'carbon:notification'
}
</script>

<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="`Alert Channels — ${graphTitle}`"
    style="width: 420px; max-width: 95vw"
    :mask-closable="true"
    :closable="true"
  >
    <div class="alert-modal-body">
      <!-- Alert ON/OFF — toggle only enabled once a rule exists -->
      <div class="alert-modal-toggle-row">
        <span class="alert-modal-label">Alert</span>
        <n-switch
          :value="alertEnabled"
          :loading="savingAlert"
          :disabled="!hasRule"
          :checked-value="true"
          :unchecked-value="false"
          @update:value="toggleAlert"
        >
          <template #checked>ON</template>
          <template #unchecked>OFF</template>
        </n-switch>
        <span
          v-if="alertEnabled"
          class="alert-state-pill alert-state-pill--active"
        >Active</span>
        <span
          v-else-if="hasRule"
          class="alert-state-pill alert-state-pill--inactive"
        >Inactive</span>
        <span
          v-else
          class="alert-state-pill alert-state-pill--unset"
        >Not configured</span>
      </div>

      <div class="alert-modal-divider" />

      <!-- Captured query preview -->
      <div
        v-if="primaryQuery"
        class="alert-query-preview"
      >
        <div class="alert-query-preview-header">
          <Icon icon="carbon:code" :width="13" />
          <span>Query captured from graph</span>
          <span class="alert-query-dialect">{{ primaryQuery.dialect.toUpperCase() }}</span>
        </div>
        <code class="alert-query-expr">{{ primaryQuery.expression }}</code>
      </div>

      <!-- Channel selector -->
      <p class="alert-modal-section-title">Notification Channels</p>
      <div
        v-if="loadingChannels"
        class="alert-modal-loading"
      >
        <div class="tfo-loader" />
        <span>Loading channels…</span>
      </div>
      <div
        v-else-if="channels.length === 0"
        class="alert-modal-empty"
      >
        No notification channels configured. Add one in Settings → Notifications.
      </div>
      <n-checkbox-group
        v-else
        v-model:value="pendingChannelIds"
      >
        <div class="alert-channel-list">
          <n-checkbox
            v-for="ch in channels"
            :key="ch.id"
            :value="ch.id"
            :disabled="!ch.enabled"
          >
            <span class="channel-option-label">
              <Icon :icon="channelIcon(ch.type)" :width="14" />
              {{ ch.name }}
              <span
                v-if="!ch.enabled"
                class="channel-disabled-tag"
              >disabled</span>
            </span>
          </n-checkbox>
        </div>
      </n-checkbox-group>
    </div>

    <template #footer>
      <!-- Clean action bar — no divider above the footer (design standard) -->
      <div class="alert-modal-footer">
        <span
          v-if="alertError"
          class="alert-modal-error"
        >
          <Icon icon="carbon:warning-filled" :width="13" />
          {{ alertError }}
        </span>
        <div class="alert-modal-footer-btns">
          <TfoButton variant="secondary" size="sm" @click="visible = false">
            Cancel
          </TfoButton>
          <TfoButton
            variant="primary"
            size="sm"
            :disabled="savingAlert || pendingChannelIds.length === 0"
            @click="confirmAlertChannels"
          >
            {{ savingAlert ? 'Saving…' : 'Apply & Enable Alert' }}
          </TfoButton>
        </div>
      </div>
    </template>
  </n-modal>
</template>

<style scoped src="@/platform/styles/components/_tfo-alert-channels-modal.scss"></style>
