<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton } from 'naive-ui'
import { TfoFilterSection, TfoSelect, TfoBadge, TfoIcon } from '@/platform'
import { useDbInventoryStore } from '@/store/db-monitoring-inventory'
import type { DatabaseType } from '@/types/db-monitoring-inventory'

const { t } = useI18n()

const props = defineProps<{
  engineType: DatabaseType | DatabaseType[]
}>()

const emit = defineEmits<{
  (e: 'filter', instanceIds: string[]): void
  (e: 'reset'): void
}>()

const inventoryStore = useDbInventoryStore()

const types = computed(() =>
  Array.isArray(props.engineType) ? props.engineType : [props.engineType],
)

const engineInstances = computed(() =>
  inventoryStore.instances.filter((i: any) => types.value.includes(i.type)),
)

const pendingInstances = ref<string[]>([])
const pendingHosts = ref<string[]>([])
const pendingDatabases = ref<string[]>([])
const pendingVersions = ref<string[]>([])
const pendingStatuses = ref<string[]>([])
const pendingProviders = ref<string[]>([])
const pendingEnvironments = ref<string[]>([])

const appliedInstances = ref<string[]>([])
const appliedHosts = ref<string[]>([])
const appliedDatabases = ref<string[]>([])
const appliedVersions = ref<string[]>([])
const appliedStatuses = ref<string[]>([])
const appliedProviders = ref<string[]>([])
const appliedEnvironments = ref<string[]>([])

function unique(field: string): { label: string; value: string }[] {
  const seen = new Set<string>()
  const opts: { label: string; value: string }[] = []
  for (const inst of engineInstances.value) {
    const val = String((inst as any)[field] ?? '')
    if (val && !seen.has(val)) {
      seen.add(val)
      opts.push({ label: val, value: val })
    }
  }
  return opts.sort((a, b) => a.label.localeCompare(b.label))
}

function uniqueNullable(field: string): { label: string; value: string }[] {
  const seen = new Set<string>()
  const opts: { label: string; value: string }[] = []
  for (const inst of engineInstances.value) {
    const raw = (inst as any)[field]
    const val = raw ? String(raw) : ''
    const label = raw ? String(raw) : '(empty)'
    if (!seen.has(val)) {
      seen.add(val)
      opts.push({ label, value: val })
    }
  }
  return opts.sort((a, b) => a.label.localeCompare(b.label))
}

const instanceOptions = computed(() =>
  engineInstances.value.map((i: any) => ({
    label: i.name || i.displayName || `${i.host}:${i.port}`,
    value: i.id,
  })),
)

const hostOptions = computed(() => unique('host'))
const databaseOptions = computed(() => uniqueNullable('databaseName'))
const versionOptions = computed(() => uniqueNullable('version'))
const statusOptions = computed(() => unique('status'))
const providerOptions = computed(() => unique('provider'))
const environmentOptions = computed(() => uniqueNullable('environment'))

const appliedFilteredInstances = computed(() => {
  return engineInstances.value.filter((i: any) => {
    if (appliedInstances.value.length > 0 && !appliedInstances.value.includes(i.id)) return false
    if (appliedHosts.value.length > 0 && !appliedHosts.value.includes(i.host)) return false
    if (appliedDatabases.value.length > 0) {
      const db = i.databaseName ? String(i.databaseName) : ''
      if (!appliedDatabases.value.includes(db)) return false
    }
    if (appliedVersions.value.length > 0) {
      const ver = i.version ? String(i.version) : ''
      if (!appliedVersions.value.includes(ver)) return false
    }
    if (appliedStatuses.value.length > 0 && !appliedStatuses.value.includes(i.status)) return false
    if (appliedProviders.value.length > 0 && !appliedProviders.value.includes(i.provider)) return false
    if (appliedEnvironments.value.length > 0) {
      const env = i.environment ? String(i.environment) : ''
      if (!appliedEnvironments.value.includes(env)) return false
    }
    return true
  })
})

const firstMatch = computed(() => appliedFilteredInstances.value[0] as any | undefined)

watch(firstMatch, (inst) => {
  if (inst) {
    inventoryStore.selectedInstanceId = inst.id
  } else {
    inventoryStore.selectedInstanceId = ''
  }
  emit('filter', appliedFilteredInstances.value.map((i: any) => i.id))
}, { immediate: true })

const matchCount = computed(() => appliedFilteredInstances.value.length)
const totalCount = computed(() => engineInstances.value.length)

function handleApply() {
  appliedInstances.value = [...pendingInstances.value]
  appliedHosts.value = [...pendingHosts.value]
  appliedDatabases.value = [...pendingDatabases.value]
  appliedVersions.value = [...pendingVersions.value]
  appliedStatuses.value = [...pendingStatuses.value]
  appliedProviders.value = [...pendingProviders.value]
  appliedEnvironments.value = [...pendingEnvironments.value]
}

function handleRefresh() {
  inventoryStore.loadInstances()
}
</script>

<template>
  <TfoFilterSection :title="t('monitoring.database.shared.filters')" icon="filter" collapsible>
    <template #actions>
      <TfoBadge size="small" :variant="matchCount > 0 ? 'success' : 'error'">
        {{ matchCount }} / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton type="primary" size="small" @click="handleApply">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="handleRefresh">
          <template #icon><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </NButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:data-base" /> {{ t('monitoring.database.shared.filter.label.instance') }}</label>
        <TfoSelect
          v-model:value="pendingInstances"
          :options="instanceOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allInstances')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
          max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:server-proxy" /> {{ t('monitoring.database.shared.filter.label.host') }}</label>
        <TfoSelect
          v-model:value="pendingHosts"
          :options="hostOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allHosts')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
          max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:checkmark-outline" /> {{ t('monitoring.database.shared.filter.label.status') }}</label>
        <TfoSelect
          v-model:value="pendingStatuses"
          :options="statusOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allStatus')"
          size="small"
          class="filter-select"
          multiple
          clearable
          max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:cloud" /> {{ t('monitoring.database.shared.filter.label.provider') }}</label>
        <TfoSelect
          v-model:value="pendingProviders"
          :options="providerOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allProviders')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
          max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:globe" /> {{ t('monitoring.database.shared.filter.label.environment') }}</label>
        <TfoSelect
          v-model:value="pendingEnvironments"
          :options="environmentOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allEnvironments')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
          max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:catalog" /> {{ t('monitoring.database.shared.filter.label.database') }}</label>
        <TfoSelect
          v-model:value="pendingDatabases"
          :options="databaseOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allDatabases')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
          max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:version" /> {{ t('monitoring.database.shared.filter.label.version') }}</label>
        <TfoSelect
          v-model:value="pendingVersions"
          :options="versionOptions"
          :placeholder="t('monitoring.database.shared.filter.ph.allVersions')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
          max-tag-count="responsive"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
