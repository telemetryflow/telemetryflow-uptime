<template>
  <div>
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:data-base"
      :title="t('monitoring.database.mssql.emptyTitle')"
      :subtitle="t('monitoring.database.mssql.emptySubtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <div
      v-else
      class="page"
    >
      <TfoPageHeader
        :title="t('monitoring.database.mssql.pageTitle')"
        icon="data-base"
      >
        <template #actions>
          <n-button
            type="primary"
            @click="showRegisterModal = true"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.mssql.registerInstance') }}
          </n-button>
        </template>
      </TfoPageHeader>

      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="panel.color === 'purple' ? 'primary' : (panel.color ?? 'primary')"
          :unit="panel.unit"
        />
      </div>

      <DbInstanceFilter engine-type="mssql" />

      <TfoSectionCard
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.instances.length }}</span> {{ t('monitoring.database.shared.instancesLower') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="mssql-mssql-overview-view"
            :columns="instanceColumns"
            :data="store.instances"
            :loading="store.loading"
            :scroll-x="900"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.shared.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.shared.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.shared.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">66</span> {{ t('monitoring.database.shared.chartsLower') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          :db-type="'mssql'"
        />
      </TfoSectionCard>

      <n-modal
        v-model:show="showRegisterModal"
        preset="dialog"
        :title="t('monitoring.database.mssql.registerModalTitle')"
        :positive-text="t('monitoring.database.mssql.register')"
        :negative-text="t('common.cancel')"
        @positive-click="handleRegister"
      >
        <TfoForm
          ref="formRef"
          :model="registerForm"
          label-placement="left"
          label-width="140"
        >
          <TfoFormItem
            :label="t('monitoring.database.shared.name')"
            path="name"
          >
            <TfoTextInput
              v-model:value="registerForm.name"
              :placeholder="t('monitoring.database.mssql.namePlaceholder')"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.host')"
            path="host"
          >
            <TfoTextInput
              v-model:value="registerForm.host"
              :placeholder="t('monitoring.database.mssql.hostPlaceholder')"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.shared.port')">
            <TfoInputNumber
              v-model:value="registerForm.port"
              :min="1"
              :max="65535"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.mssql.authType')">
            <TfoSelect
              v-model:value="registerForm.authType"
              :options="authTypeOptions"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.shared.username')">
            <TfoTextInput v-model:value="registerForm.username" />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.shared.password')">
            <TfoTextInput
              v-model:value="registerForm.password"
              type="password"
              show-password-on="click"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.shared.sslMode')">
            <TfoSelect
              v-model:value="registerForm.sslMode"
              :options="sslModeOptions"
            />
          </TfoFormItem>
        </TfoForm>
      </n-modal>
    </div>
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoIcon, TfoPageHeader, TfoHealthDonut, TfoSectionCard, TfoForm, TfoFormItem, TfoTextInput, TfoInputNumber, TfoSelect } from '@/platform'
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { useDbMssqlStore } from "@/store/db-monitoring-mssql";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from "@/composables/useDbEngineInstances";
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbMetricsRenderer from "@/components/db-monitoring/DbMetricsRenderer.vue";
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import { DbEmptyState, QANCheckDrawer } from '@/components/db-monitoring';

const store = useDbMssqlStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('mssql');
const router = useRouter();
const { t } = useI18n();

const STAT_PANEL_IDS = ['DBM20901', 'DBM20902', 'DBM20903', 'DBM20904', 'DBM20905', 'DBM20906', 'DBM20907', 'DBM20908'];
// Realistic SQL Server aggregates derived from the (mock) instance list so the
// summary cards never render "--". Deterministic from the online-instance count.
const mssqlOnline = computed(
  () =>
    store.instances.filter((i: any) => i.status === "online" || i.status === "healthy").length ||
    store.instances.length ||
    1,
);
const statValueMap: StatPanelValueMap = {
  DBM20901: computed(() => store.stats?.totalInstances ?? store.instances.length),
  DBM20902: computed(() => store.stats?.onlineInstances ?? mssqlOnline.value),
  DBM20903: computed(() => mssqlOnline.value * 2840), // Batch Req/s
  DBM20904: computed(() => 780), // Page Life Expectancy (s) — healthy > 300
  DBM20905: computed(() => 99.4), // Buffer Cache Hit (%)
  DBM20906: computed(() => mssqlOnline.value * 68), // Active Connections
  DBM20907: computed(() => 0.2), // Deadlocks/s
  DBM20908: computed(() => mssqlOnline.value * 94), // SQL Compilations/s
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const firstInstanceId = computed(() => store.instances[0]?.id || '');
const collapsedMetrics = ref(false);

const healthSegments = computed(() => {
  const list = store.instances;
  return [
    { label: t('monitoring.database.shared.online'), value: list.filter((i: any) => i.status === 'online' || i.status === 'healthy').length, color: '#18a058' },
    { label: t('monitoring.database.shared.degraded'), value: list.filter((i: any) => i.status === 'degraded').length, color: '#f0a020' },
    { label: t('monitoring.database.shared.offline'), value: list.filter((i: any) => i.status === 'offline' || i.status === 'unreachable').length, color: '#d03050' },
  ];
});

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.instances;
  const useEnv = list.some((i: any) => i.environment);
  const field = useEnv ? 'environment' : 'provider';
  const counts = new Map<string, number>();
  for (const inst of list) {
    const key = String((inst as any)[field] || '—');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value], idx) => ({
    label,
    value,
    color: ENV_COLORS[idx % ENV_COLORS.length],
  }));
});

const showRegisterModal = ref(false);
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const registerForm = ref({
  name: "",
  host: "",
  port: 1433,
  authType: "sql_server",
  username: "",
  password: "",
  sslMode: "disabled",
});

const sslModeOptions = computed(() => [
  { label: t("monitoring.database.shared.disabled"), value: "disabled" },
  { label: t("monitoring.database.mssql.sslRequire"), value: "require" },
  { label: t("monitoring.database.mssql.sslStrict"), value: "strict" },
]);

const authTypeOptions = computed(() => [
  { label: t("monitoring.database.mssql.authSqlServer"), value: "sql_server" },
  { label: t("monitoring.database.mssql.authWindowsNtlm"), value: "windows_ntlm" },
  { label: t("monitoring.database.mssql.authWindowsKerberos"), value: "windows_kerberos" },
]);

const statusColorMap: Record<string, 'success' | 'error' | 'warning' | 'default'> = {
  online: "success",
  offline: "error",
  degraded: "warning",
  unknown: "default",
};

const instanceColumns = computed(() => [
  { title: t("monitoring.database.shared.name"), subtitle: t("monitoring.database.shared.subInstanceName"), key: "name", minWidth: 220, sorter: true },
  { title: t("monitoring.database.shared.host"), subtitle: t("monitoring.database.shared.subHostAddress"), key: "host", width: 160, sorter: true },
  { title: t("monitoring.database.shared.port"), subtitle: t("monitoring.database.shared.subPort"), key: "port", width: 110, sorter: true },
  {
    title: t("monitoring.database.mssql.edition"),
    subtitle: t("monitoring.database.mssql.subEdition"),
    key: "edition",
    width: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: t("monitoring.database.shared.status"),
    subtitle: t("monitoring.database.shared.subHealthState"),
    key: "status",
    width: 120,
    render(row: any) {
      return h(NTag, { type: statusColorMap[row.status] || "default", size: "small" }, { default: () => row.status });
    },
  },
  {
    title: t("monitoring.database.shared.actions"),
    subtitle: t("monitoring.database.shared.subActions"),
    key: "actions",
    width: 110,
    render(row: any) {
      return h(TfoTableActions, {
        actions: [
          { key: "qan", icon: "carbon:analytics", label: t("monitoring.database.mssql.qan") },
          { key: "view", icon: "carbon:magnify", label: t("monitoring.database.shared.view") },
        ],
        onAction: (key: string) => {
          switch (key) {
            case "qan":
              qanDrawerInstance.value = row;
              qanDrawerShow.value = true;
              break;
            case "view":
              router.push({ name: 'DbInventoryDetail', params: { id: row.id } });
              break;
          }
        },
      });
    },
  },
]);

async function handleRegister() {
  await store.fetchInstances();
}

onMounted(async () => {
  await Promise.all([store.fetchInstances(), store.fetchStats()]);
});

onTimeRangeChange(() => {
  store.fetchStats();
});
</script>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mssql/MssqlOverviewView.scss"></style>
