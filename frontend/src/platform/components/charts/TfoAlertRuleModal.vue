<script setup lang="ts">
// TfoAlertRuleModal — full "Create / Edit Alert Rule" vertical-tab form for a
// chart panel. Wraps AlertRuleFormModal (query + condition + threshold +
// severity + channels) and persists the rule via useGraphAlert, stamping the
// source graphId + stable fingerprint so the alert is traceable to its origin.
//
// Mounted lazily by the host (only on first open) so the alert rule/channel
// fetch does NOT run for every chart on a page — matching TfoAlertChannelsModal.
import { computed } from 'vue'
import AlertRuleFormModal from '@/views/alerts/components/AlertRuleFormModal.vue'
import { useGraphAlert, type GraphAlertFormPayload } from '@/composables/useGraphAlert'
import type { GraphDefaultQuery } from '@/constants/graphs/types'

interface Props {
  show: boolean
  graphId: string
  graphTitle: string
  queries?: GraphDefaultQuery[]
  description?: string
}
const props = withDefaults(defineProps<Props>(), {
  queries: () => [],
  description: '',
})

const emit = defineEmits<{
  'update:show': [value: boolean]
  /** Fires with the new enabled-state after a successful save. */
  'update:enabled': [value: boolean]
}>()

const {
  alertEnabled,
  ruleFormInitial,
  fingerprint,
  primaryQuery,
  saveRuleFromForm,
} = useGraphAlert(props.graphId, props.graphTitle, props.queries)

const sourceInfo = computed(() => ({
  graphId: props.graphId,
  fingerprint: fingerprint.value,
}))

async function onSave(payload: GraphAlertFormPayload) {
  const ok = await saveRuleFromForm(payload)
  if (ok) emit('update:enabled', alertEnabled.value)
}
</script>

<template>
  <AlertRuleFormModal
    :show="show"
    :rule="(ruleFormInitial as any)"
    :initial-query="primaryQuery?.expression ?? ''"
    :initial-name="graphTitle"
    :initial-description="description"
    :source-info="sourceInfo"
    @update:show="(v: boolean) => emit('update:show', v)"
    @save="onSave"
  />
</template>
