<script setup lang="ts">
/**
 * Device Sensors panel (NIC Wave 2) — TfoDetailPanel drawer listing every
 * sensor on a device with its last value, status, and thresholds. Opened from
 * the device inventory row action. Read-only this wave (sensor CRUD lands on the
 * management surface later); data comes from GET devices/:id/sensors.
 */
import { h, ref, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  getDeviceSensors,
  type NicDevice,
  type NicSensor,
  type NicSensorStatus,
} from "@/api/network-infrastructure";

const props = defineProps<{ show: boolean; device: NicDevice | null }>();
const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

// Bridge: show prop ↔ layout store (TfoDetailPanel open state).
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(
  () => layoutStore.detailPanelOpen,
  (val) => { if (!val && props.show) emit("update:show", false); },
);

const loading = ref(false);
const sensors = ref<NicSensor[]>([]);

async function load(deviceId: string) {
  loading.value = true;
  try {
    const res = await getDeviceSensors(deviceId);
    sensors.value = res.items;
  } catch {
    sensors.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.show, props.device?.id] as const,
  ([show, id]) => {
    if (show && id) void load(id);
  },
  { immediate: true },
);

const STATUS_VARIANT: Record<NicSensorStatus, "success" | "warning" | "error" | "default"> = {
  ok: "success",
  warning: "warning",
  error: "error",
  none: "default",
};

const counts = computed(() => {
  const c = { ok: 0, warning: 0, error: 0, none: 0 };
  for (const s of sensors.value) c[s.lastStatus] += 1;
  return c;
});

const panelTitle = computed(() =>
  props.device ? props.device.name : t("network.infrastructure.sensorsPanel.title"),
);

function fmtValue(s: NicSensor): string {
  if (s.lastValue == null) return "—";
  return `${s.lastValue}${s.unit ? ` ${s.unit}` : ""}`;
}
function fmtThreshold(s: NicSensor): string {
  const parts: string[] = [];
  if (s.warningThreshold != null) parts.push(`${t("network.infrastructure.sensorsPanel.warn")} ${s.warningThreshold}`);
  if (s.errorThreshold != null) parts.push(`${t("network.infrastructure.sensorsPanel.err")} ${s.errorThreshold}`);
  return parts.length ? parts.join(" · ") : "—";
}

const columns = computed<DataTableColumns<NicSensor>>(() => [
  {
    title: t("network.infrastructure.sensorsPanel.cols.name"),
    key: "name",
    render: (row) =>
      h("div", {}, [
        h("div", { style: { fontWeight: 600 } }, row.name),
        h(
          "div",
          { style: { fontSize: "0.6875rem", color: "var(--n-text-color-3)" } },
          `${row.sensorType} · ${row.protocol}`,
        ),
      ]),
  },
  {
    title: t("network.infrastructure.sensorsPanel.cols.value"),
    key: "lastValue",
    render: (row) => fmtValue(row),
  },
  {
    title: t("network.infrastructure.sensorsPanel.cols.status"),
    key: "lastStatus",
    render: (row) =>
      h(
        TfoBadge,
        { variant: STATUS_VARIANT[row.lastStatus] ?? "default" },
        { default: () => t(`network.infrastructure.sensorsPanel.sensorStatus.${row.lastStatus}`) },
      ),
  },
  {
    title: t("network.infrastructure.sensorsPanel.cols.thresholds"),
    key: "thresholds",
    render: (row) => fmtThreshold(row),
  },
]);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="panelTitle"
    icon="carbon:meter-alt"
    :loading="loading"
  >
    <template v-if="device" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:meter-alt"
        accent="primary"
        :label="t('network.infrastructure.sensorsPanel.stats.total')"
        :value="String(sensors.length)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:checkmark-filled"
        accent="success"
        :label="t('network.infrastructure.sensorsPanel.stats.ok')"
        :value="String(counts.ok)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:warning-alt-filled"
        accent="warning"
        :label="t('network.infrastructure.sensorsPanel.stats.warning')"
        :value="String(counts.warning)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:error-filled"
        accent="error"
        :label="t('network.infrastructure.sensorsPanel.stats.error')"
        :value="String(counts.error)"
      />
    </template>

    <TfoDataTable
      :title="t('network.infrastructure.sensorsPanel.tableTitle')"
      :subtitle="t('network.infrastructure.sensorsPanel.tableSubtitle')"
      icon="carbon:meter-alt"
      :columns="columns"
      :data="sensors"
      :loading="loading"
      size="small"
      :empty-text="t('network.infrastructure.sensorsPanel.empty')"
    />

    <template #foot>
      <TfoButton variant="ghost" @click="layoutStore.toggleDetailPanel(false)">
        <template #icon-left><TfoIcon icon="carbon:close" :size="16" /></template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
