<script setup lang="ts">
import { h, computed } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import type { NatsCoreSubjectRow } from "@/api/queue-nats-core";

interface Props {
  subjects: NatsCoreSubjectRow[];
  loading?: boolean;
}
withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();

function fmtBytes(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB/s`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)} KB/s`;
  return `${n} B/s`;
}

const columns = computed<DataTableColumns<NatsCoreSubjectRow>>(() => [
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colSubject"), caption: t("monitoring.queue.shared.natsTopicCaption") }), key: "subject", minWidth: 220 },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colMessages"), caption: t("monitoring.queue.shared.perSecondCaption") }),
    key: "messagesPerSec",
    width: 130,
    render: (row) => t("monitoring.queue.shared.msgPerSecValue", { value: row.messagesPerSec.toLocaleString() }),
  },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colSubscribers"), caption: t("monitoring.queue.shared.activeCaption") }), key: "subscribers", width: 130 },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colBandwidth"), caption: t("monitoring.queue.shared.throughputCaption") }),
    key: "bytesPerSec",
    width: 140,
    render: (row) => fmtBytes(row.bytesPerSec),
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.queue.shared.subjects')"
    icon="carbon:tree-view"
    :columns="columns"
    :data="subjects"
    :loading="loading"
    :scroll-x="620"
    :row-key="(row: any) => row.subject"
    searchable
    :search-keys="['subject']"
    show-count
    :count-label="t('monitoring.queue.shared.countSubjects')"
    exportable
    export-filename="nats-core-subjects"
  />
</template>
