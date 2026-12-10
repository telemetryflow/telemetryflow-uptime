<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoIcon, TfoPageHeader, TfoBadge, TfoSectionCard, TfoInput, TfoButton, TfoFormItem } from '@/platform'
import { useMessage, NForm } from 'naive-ui';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import type { DatabaseTypeMetadata } from '@/types/db-monitoring-inventory';
import { dbMonitoringInventoryApi } from '@/api/db-monitoring-inventory';
import { getApiErrorMessage } from '@/utils/api-error';
import {
  DatabaseTypeCard,
  ConnectionConfigForm,
  CollectionConfigForm,
  TagEditor,
  TestConnectionResultCard,
} from '@/components/db-monitoring';
import type { TestResult } from '@/components/db-monitoring';

const router = useRouter();
const message = useMessage();
const store = useDbInventoryStore();
const { t } = useI18n();

const currentStep = ref(0);
const selectedType = ref<string>('');
const selectedMeta = computed(() => availableTypes.value.find((t) => t.type === selectedType.value));
const connectionForm = ref<Record<string, unknown>>({});
const collectionForm = ref({
  collectionIntervalSeconds: 30,
  queryAnalyticsEnabled: false,
  schemaMonitoringEnabled: false,
  includeDatabases: [] as string[],
  excludeDatabases: [] as string[],
});
const tags = ref<Array<{ key: string; value: string }>>([]);
const instanceName = ref('');
const testResult = ref<TestResult | null>(null);
const testing = ref(false);
const saving = ref(false);

const availableTypes = ref<DatabaseTypeMetadata[]>([]);

const stepLabels = computed(() => [
  t('monitoring.database.inventory.stepSelectType'),
  t('monitoring.database.inventory.stepConnection'),
  t('monitoring.database.inventory.stepTest'),
  t('monitoring.database.inventory.stepConfigure'),
  t('monitoring.database.inventory.stepReview'),
]);

const typeCategories = computed(() => {
  const cats: Record<string, DatabaseTypeMetadata[]> = {};
  for (const t of availableTypes.value) {
    if (!cats[t.category]) cats[t.category] = [];
    cats[t.category].push(t);
  }
  return cats;
});

const categoryLabels = computed<Record<string, string>>(() => ({
  relational: t('monitoring.database.inventory.categoryRelational'),
  document: t('monitoring.database.inventory.categoryDocument'),
  columnar: t('monitoring.database.inventory.categoryColumnar'),
  'key-value': t('monitoring.database.inventory.categoryKeyValue'),
  'time-series': t('monitoring.database.inventory.categoryTimeSeries'),
}));

const categoryIcons: Record<string, string> = {
  relational: 'carbon:sql',
  document: 'carbon:document-blank',
  columnar: 'carbon:column',
  'key-value': 'carbon:key',
  'time-series': 'carbon:time-plot',
};

function selectType(type: string) {
  selectedType.value = type;
  const meta = availableTypes.value.find((t) => t.type === type);
  if (meta) {
    connectionForm.value = { port: meta.defaultPort };
  }
  currentStep.value = 1;
}

async function runConnectionTest() {
  testing.value = true;
  testResult.value = null;
  try {
    const result = await dbMonitoringInventoryApi.testConnectionAdHoc(selectedType.value, connectionForm.value);
    testResult.value = {
      success: result.success,
      latencyMs: result.latencyMs ?? 0,
      version: result.version,
      error: result.error,
    };
  } catch (e: any) {
    testResult.value = {
      success: false,
      latencyMs: 0,
      error: getApiErrorMessage(e, t('monitoring.database.inventory.connectionTestFailed')),
    };
  } finally {
    testing.value = false;
  }
}

watch(() => currentStep.value, (step, prev) => {
  if (step === 2 && prev !== undefined) runConnectionTest();
});

function goToStep(step: number) {
  if (step <= currentStep.value || (step === currentStep.value + 1)) {
    currentStep.value = step;
  }
}

async function save() {
  saving.value = true;
  try {
    const result = await store.registerInstance({
      type: selectedType.value as any,
      name: instanceName.value || `${selectedType.value}-${connectionForm.value.host}`,
      host: connectionForm.value.host as string,
      port: connectionForm.value.port as number,
      database_name: (connectionForm.value.databaseName as string) ?? undefined,
      connection_config: connectionForm.value,
      collection_config: collectionForm.value as any,
      tags: tags.value,
    });
    message.success(t('monitoring.database.inventory.instanceRegistered'));
    const { useDbInventoryStore } = await import('@/store/db-monitoring-inventory');
    useDbInventoryStore().$reset();
    router.push('/db-monitoring/inventory');
  } catch (e: any) {
    message.error(e.message ?? t('monitoring.database.inventory.registerFailed'));
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  availableTypes.value = await dbMonitoringInventoryApi.getTypes();
});
</script>

<template>
  <div class="page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('monitoring.database.inventory.addPageTitle')"
      :subtitle="t('monitoring.database.inventory.addPageSubtitle')"
    >
      <template #actions>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="router.push('/db-monitoring/inventory')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('monitoring.database.shared.back') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- Step Indicator -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.addPageSteps')"
      icon="carbon:list-numbered"
    >
      <template #actions>
        <TfoBadge variant="info">
          {{ currentStep + 1 }} / {{ stepLabels.length }}
        </TfoBadge>
      </template>
      <div>
        <nav
          class="step-bar"
          :aria-label="t('monitoring.database.inventory.addPageSteps')"
        >
          <button
            v-for="(label, idx) in stepLabels"
            :key="idx"
            type="button"
            class="step-item"
            :class="{
              active: currentStep === idx,
              done: currentStep > idx,
              clickable: idx <= currentStep,
            }"
            :disabled="idx > currentStep"
            :aria-current="currentStep === idx ? 'step' : undefined"
            @click="idx <= currentStep && goToStep(idx)"
          >
            <span class="step-circle">
              <TfoIcon
                v-if="currentStep > idx"
                icon="carbon:checkmark-filled"
                :size="18"
              />
              <span v-else>{{ idx + 1 }}</span>
            </span>
            <span class="step-text">{{ label }}</span>
            <TfoIcon
              v-if="idx < stepLabels.length - 1"
              icon="carbon:chevron-right"
              :size="16"
              class="step-arrow"
            />
          </button>
        </nav>
      </div>
    </TfoSectionCard>

    <!-- Step 0: Select Type -->
    <template v-if="currentStep === 0">
      <TfoSectionCard
        v-for="(types, category) in typeCategories"
        :key="category"
        :title="categoryLabels[category] || category"
        :icon="categoryIcons[category] || 'carbon:data-base'"
      >
        <template #actions>
          <span class="section-badge badge-info">
            <span class="badge-number">{{ types.length }}</span> {{ t('monitoring.database.inventory.types') }}
          </span>
        </template>
        <div class="db-type-grid grid grid--4">
          <DatabaseTypeCard
            v-for="t in types"
            :key="t.type"
            :type="t"
            :selected="selectedType === t.type"
            @select="selectType"
          />
        </div>
      </TfoSectionCard>
    </template>

    <!-- Step 1: Connection -->
    <template v-if="currentStep === 1">
      <TfoSectionCard
        :title="t('monitoring.database.inventory.connectionSettings')"
        icon="carbon:connect"
      >
        <template #actions>
          <TfoBadge
            v-if="selectedMeta"
            variant="info"
          >
            {{ selectedMeta.type }} · {{ t('monitoring.database.inventory.portLabel') }} {{ selectedMeta.defaultPort }}
          </TfoBadge>
        </template>
        <div>
          <!-- Same NForm label-placement/width as ConnectionConfigForm so the
               Instance Name label + input line up with Host / Port / SSL Mode. -->
          <NForm
            label-placement="left"
            label-width="140"
          >
            <TfoFormItem :label="t('monitoring.database.inventory.instanceName')">
              <div class="field-with-hint">
                <TfoInput
                  v-model:value="instanceName"
                  :placeholder="`${selectedType}-${connectionForm.host || 'instance'}`"
                />
                <span class="field-hint">{{ t('monitoring.database.inventory.instanceNameHint') }}</span>
              </div>
            </TfoFormItem>
          </NForm>
          <div class="add-divider" />
          <ConnectionConfigForm
            v-model="connectionForm"
            :db-type="selectedType"
          />
        </div>
        <div class="section-footer">
          <TfoButton
            variant="secondary"
            @click="currentStep = 0"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
            {{ t('monitoring.database.shared.back') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            @click="currentStep = 2"
          >
            {{ t('monitoring.database.inventory.testConnection') }}
            <template #icon-right>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
          </TfoButton>
        </div>
      </TfoSectionCard>
    </template>

    <!-- Step 2: Test Connection -->
    <template v-if="currentStep === 2">
      <TfoSectionCard
        :title="t('monitoring.database.inventory.connectionTest')"
        icon="carbon:connect"
      >
        <template #actions>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="testing"
            @click="runConnectionTest"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('monitoring.database.inventory.retry') }}
          </TfoButton>
        </template>
        <div>
          <TestConnectionResultCard
            :result="testResult"
            :loading="testing"
          />
        </div>
        <div class="section-footer">
          <TfoButton
            variant="secondary"
            @click="currentStep = 1"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
            {{ t('monitoring.database.shared.back') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            @click="currentStep = 3"
          >
            {{ testResult?.success ? t('monitoring.database.inventory.continue') : t('monitoring.database.inventory.skip') }}
            <template #icon-right>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
          </TfoButton>
        </div>
      </TfoSectionCard>
    </template>

    <!-- Step 3: Configure -->
    <template v-if="currentStep === 3">
      <TfoSectionCard
        :title="t('monitoring.database.inventory.collectionConfiguration')"
        icon="carbon:settings-adjust"
      >
        <div>
          <CollectionConfigForm v-model="collectionForm" />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.inventory.colTags')"
        icon="carbon:tag"
      >
        <div>
          <TagEditor v-model="tags" />
        </div>
        <div class="section-footer">
          <TfoButton
            variant="secondary"
            @click="currentStep = 2"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
            {{ t('monitoring.database.shared.back') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            @click="currentStep = 4"
          >
            {{ t('monitoring.database.inventory.stepReview') }}
            <template #icon-right>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
          </TfoButton>
        </div>
      </TfoSectionCard>
    </template>

    <!-- Step 4: Review -->
    <template v-if="currentStep === 4">
      <TfoSectionCard
        :title="t('monitoring.database.inventory.reviewRegister')"
        icon="carbon:checkmark-outline"
      >
        <div>
          <div class="review-grid">
            <div class="review-item">
              <span class="review-label">{{ t('monitoring.database.shared.type') }}</span>
              <TfoBadge variant="info">
                {{ selectedType }}
              </TfoBadge>
            </div>
            <div class="review-item">
              <span class="review-label">{{ t('monitoring.database.shared.name') }}</span>
              <span class="review-value">{{ instanceName || `${selectedType}-${connectionForm.host}` }}</span>
            </div>
            <div class="review-item">
              <span class="review-label">{{ t('monitoring.database.inventory.hostColonPort') }}</span>
              <span class="review-value">{{ connectionForm.host }}:{{ connectionForm.port }}</span>
            </div>
            <div
              v-if="connectionForm.databaseName"
              class="review-item"
            >
              <span class="review-label">{{ t('monitoring.database.shared.database') }}</span>
              <span class="review-value">{{ connectionForm.databaseName }}</span>
            </div>
            <div class="review-item">
              <span class="review-label">{{ t('monitoring.database.inventory.collectionInterval') }}</span>
              <span class="review-value">{{ collectionForm.collectionIntervalSeconds }}s</span>
            </div>
            <div class="review-item">
              <span class="review-label">{{ t('monitoring.database.shared.queryAnalytics') }}</span>
              <TfoBadge :variant="collectionForm.queryAnalyticsEnabled ? 'success' : 'default'">
                {{ collectionForm.queryAnalyticsEnabled ? t('monitoring.database.shared.enabled') : t('monitoring.database.shared.disabled') }}
              </TfoBadge>
            </div>
            <div class="review-item">
              <span class="review-label">{{ t('monitoring.database.inventory.schemaMonitoring') }}</span>
              <TfoBadge :variant="collectionForm.schemaMonitoringEnabled ? 'success' : 'default'">
                {{ collectionForm.schemaMonitoringEnabled ? t('monitoring.database.shared.enabled') : t('monitoring.database.shared.disabled') }}
              </TfoBadge>
            </div>
            <div
              v-if="tags.length > 0"
              class="review-item full"
            >
              <span class="review-label">{{ t('monitoring.database.inventory.colTags') }}</span>
              <div class="tfo-badge-row">
                <TfoBadge
                  v-for="tag in tags"
                  :key="tag.key"
                  variant="default"
                >
                  {{ tag.key }}={{ tag.value }}
                </TfoBadge>
              </div>
            </div>
          </div>
        </div>
        <div class="section-footer">
          <TfoButton
            variant="secondary"
            @click="currentStep = 3"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
            {{ t('monitoring.database.shared.back') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            :disabled="saving"
            @click="save"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.inventory.registerInstance') }}
          </TfoButton>
        </div>
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/inventory/add.scss"></style>
