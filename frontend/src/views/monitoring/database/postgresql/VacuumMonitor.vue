<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader, TfoIcon, TfoSectionCard , TfoSelect, timeCell } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import {
  NSpace,
  NSpin,
  NTag,
  NProgress,
  } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbPostgresqlStore } from "@/store/db-monitoring-postgresql";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import XIDWraparoundGauge from "./components/XIDWraparoundGauge.vue";
import DeadTuplesChart from "./components/DeadTuplesChart.vue";
import type {
  TableStat,
  VacuumProgressEntry,
} from "@/types/db-monitoring-postgresql";
import { h } from "vue";

const { t } = useI18n();
const router = useRouter();
const store = useDbPostgresqlStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();

const selectedInstanceId = ref<string>("");
const instanceOptions = computed(() =>
  store.instances.map((inst) => ({
    label: inst.displayName || inst.name,
    value: inst.id,
  })),
);

const vacuumStatus = computed(() => store.vacuumStatus);
const tableStats = computed(() => store.tableStats);

// Tables needing vacuum: dead tuple ratio > 10% or no vacuum in > 7 days
const tablesNeedingVacuum = computed(() => {
  if (!tableStats.value.length) return [];
  const sevenDaysAgo = Date.now() - 7 * 86400_000;
  return tableStats.value.filter((t) => {
    const highDeadRatio = t.deadTupleRatio > 0.1;
    const noRecentVacuum =
      (!t.lastVacuum && !t.lastAutovacuum) ||
      (t.lastAutovacuum && new Date(t.lastAutovacuum).getTime() < sevenDaysAgo);
    return highDeadRatio || noRecentVacuum;
  });
});

function severityTag(deadRatio: number): "success" | "warning" | "error" {
  if (deadRatio < 0.05) return "success";
  if (deadRatio < 0.1) return "warning";
  return "error";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

const vacuumProgressColumns = computed<DataTableColumns<VacuumProgressEntry>>(() => [
  { title: t('monitoring.database.postgresql.tables.colTable'), subtitle: t('monitoring.database.postgresql.vacuum.sub.table'), key: "tableName", minWidth: 220 },
  {
    title: t('monitoring.database.postgresql.vacuum.colPhase'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.phase'),
    key: "phase",
    width: 180,
    render: (row) => h(NTag, { size: "small" }, () => row.phase),
  },
  {
    title: t('monitoring.database.postgresql.vacuum.colProgress'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.progress'),
    key: "progressPct",
    width: 200,
    render: (row) =>
      h(NProgress, {
        type: "line",
        percentage: row.progressPct,
        showIndicator: true,
      }),
  },
]);

const tablesColumns = computed<DataTableColumns<TableStat>>(() => [
  { title: t('monitoring.database.postgresql.tables.colSchema'), subtitle: t('monitoring.database.postgresql.vacuum.sub.schema'), key: "schemaname", width: 120 },
  { title: t('monitoring.database.postgresql.tables.colTable'), subtitle: t('monitoring.database.postgresql.vacuum.sub.table'), key: "tablename", minWidth: 220 },
  {
    title: t('monitoring.database.postgresql.vacuum.colDeadRatio'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.deadRatio'),
    key: "deadTupleRatio",
    width: 120,
    sorter: true,
    render: (row) =>
      h(
        NTag,
        { type: severityTag(row.deadTupleRatio), size: "small" },
        () => `${(row.deadTupleRatio * 100).toFixed(1)}%`,
      ),
  },
  {
    title: t('monitoring.database.postgresql.vacuum.colLiveTuples'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.liveTuples'),
    key: "liveTup",
    width: 110,
    render: (row) => row.liveTup.toLocaleString(),
  },
  {
    title: t('monitoring.database.postgresql.vacuum.colDeadTuples'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.deadTuples'),
    key: "deadTup",
    width: 110,
    render: (row) => row.deadTup.toLocaleString(),
  },
  {
    title: t('monitoring.database.postgresql.tables.colTotalSize'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.totalSize'),
    key: "totalSize",
    width: 110,
    render: (row) => formatBytes(row.totalSize),
  },
  {
    title: t('monitoring.database.postgresql.tables.colLastVacuum'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.lastVacuum'),
    key: "lastVacuum",
    width: 150,
    render: (row) => (row.lastVacuum ? timeCell(row.lastVacuum) : "-"),
  },
  {
    title: t('monitoring.database.postgresql.vacuum.colLastAutovacuum'),
    subtitle: t('monitoring.database.postgresql.vacuum.sub.lastAutovacuum'),
    key: "lastAutovacuum",
    width: 150,
    render: (row) =>
      (row.lastAutovacuum ? timeCell(row.lastAutovacuum) : "-"),
  },
]);

async function loadVacuumData() {
  if (!selectedInstanceId.value) return;
  await Promise.all([
    store.fetchVacuumStatus(selectedInstanceId.value),
    store.fetchTables(selectedInstanceId.value),
  ]);
}

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    selectedInstanceId.value = store.instances[0].id;
    await loadVacuumData();
  }
});

onTimeRangeChange(() => {
  loadVacuumData();
});
</script>

<template>
  <div class="dbm-page">
    <TfoPageHeader
      :title="t('monitoring.database.postgresql.vacuumPage.title')"
      :subtitle="t('monitoring.database.postgresql.vacuumPage.subtitle')"
      icon="carbon:document"
    />

    <TfoSectionCard
      :title="t('monitoring.database.postgresql.vacuum.vacuumMonitor')"
      icon="carbon:clean"
    >
      <template #actions>
        <TfoSelect
          v-model:value="selectedInstanceId"
          :options="instanceOptions"
          style="width: 250px"
          @update:value="loadVacuumData"
        />
      </template>
    </TfoSectionCard>

    <NSpin
      v-if="store.loadingVacuum || store.loadingTables"
      size="large"
      class="flex justify-center py-20"
    />

    <template v-else-if="vacuumStatus">
      <TfoSectionCard
        :title="t('monitoring.database.postgresql.vacuum.xidWraparound')"
        icon="carbon:warning-alt"
      >
          <div class="graphs-grid">
            <div class="info-card">
              <XIDWraparoundGauge :xid-age-pct="vacuumStatus.xidAgePct" />
            </div>
            <div class="info-card">
              <NSpace vertical>
                <div><strong>{{ t('monitoring.database.postgresql.vacuum.activeWorkers') }}:</strong> {{ vacuumStatus.workersActive }}</div>
                <div>
                  <strong>{{ t('monitoring.database.postgresql.vacuum.tablesNeedingVacuum') }}:</strong>
                  <NTag
                    :type="vacuumStatus.tablesNeedingVacuum > 0 ? 'warning' : 'success'"
                    size="small"
                    class="ml-1"
                  >
                    {{ vacuumStatus.tablesNeedingVacuum }}
                  </NTag>
                </div>
                <div><strong>{{ t('monitoring.database.postgresql.vacuum.totalDeadTuples') }}:</strong> {{ vacuumStatus.deadTuplesTotal.toLocaleString() }}</div>
              </NSpace>
            </div>
          </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.postgresql.vacuum.deadTuples')"
        icon="carbon:chart-bar"
      >
        <DeadTuplesChart :instance-id="selectedInstanceId" />
      </TfoSectionCard>

      <TfoSectionCard
        v-if="vacuumStatus.vacuumProgress.length > 0"
        :title="t('monitoring.database.postgresql.vacuum.vacuumProgress')"
        icon="carbon:progress-bar"
      >
        <div class="table-content">
          <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'postgresql-vacuum-monitor'"
            :scroll-x="600"
            :columns="vacuumProgressColumns"
            :data="vacuumStatus.vacuumProgress"
            :row-key="(row: VacuumProgressEntry) => row.tableName"
            size="small"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.postgresql.vacuum.tablesNeedingAttention')"
        icon="carbon:warning"
      >
        <div
          v-if="tablesNeedingVacuum.length === 0"
          class="text-center text-gray-400 py-8 table-content"
        >
          {{ t('monitoring.database.postgresql.vacuum.allTablesHealthy') }}
        </div>
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'postgresql-vacuum-monitor'"
          v-else
          :scroll-x="1090"
          :columns="tablesColumns"
          :data="tablesNeedingVacuum"
          :row-key="(row: TableStat) => `${row.schemaname}.${row.tablename}`"
          :page-size="15"
          size="small"
        />
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/VacuumMonitor.scss"></style>
