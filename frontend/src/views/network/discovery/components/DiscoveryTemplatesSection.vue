<script setup lang="ts">
// Device templates datatable — vendor/model-pattern templates whose sensor
// bundle auto-applies on device registration/discovery.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import type { NicDeviceTemplate } from "@/api/network-infrastructure";

const props = defineProps<{ templates: NicDeviceTemplate[]; loading: boolean }>();

const { t } = useI18n();
const collapsed = ref(false);

const columns = computed<DataTableColumns<NicDeviceTemplate>>(() => [
  { title: t("network.discovery.templates.name"), key: "name", minWidth: 200 },
  { title: t("network.discovery.templates.vendor"), key: "vendor", width: 150 },
  {
    title: t("network.discovery.templates.modelPattern"),
    key: "modelPattern",
    minWidth: 180,
    render: (row) =>
      h("span", { style: { fontFamily: "monospace", fontSize: "0.75rem" } }, row.modelPattern),
  },
  {
    title: t("network.discovery.templates.sensors"),
    key: "sensorBundle",
    width: 130,
    align: "right",
    render: (row) =>
      h(
        TfoBadge,
        { variant: "info" },
        { default: () => String(row.sensorBundle?.length ?? 0) },
      ),
  },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('network.discovery.templates.title')"
    :subtitle="t('network.discovery.templates.subtitle')"
    icon="carbon:template"
    accent="info"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.templates"
      :loading="props.loading"
      :scroll-x="660"
      size="small"
      show-count
      :count-label="t('network.discovery.templates.countLabel')"
      searchable
      :search-placeholder="t('network.discovery.templates.searchPlaceholder')"
      :search-columns="['name', 'vendor', 'modelPattern']"
      exportable
      export-filename="network-device-templates"
      :empty-text="t('network.discovery.templates.empty')"
    />
  </TfoSectionCard>
</template>
