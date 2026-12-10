<script setup lang="ts">
/**
 * ReleaseArtifactsSection — the Source Maps / debug artifacts panel for a release
 * (spec §14.2). Lists uploaded artifacts and lets an operator upload a .map file
 * (base64 of the raw bytes; the backend gzips + stores it). Grouped in one
 * TfoSectionCard. Upload requires errors:artifacts (enforced server-side).
 */
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import {
  TfoSectionCard,
  TfoDataTable,
  TfoBadge,
  TfoButton,
  TfoIcon,
  TfoTableHeaderCell,
  timeCell,
} from "@/platform";
import { getExportFilename } from "@/utils/export";
import type { ReleaseArtifact, ArtifactKind, UploadArtifactBody } from "@/api/error-tracking";

defineProps<{
  artifacts: ReleaseArtifact[];
  loading: boolean;
  uploading: boolean;
}>();

const emit = defineEmits<{ upload: [body: UploadArtifactBody] }>();

const { t } = useI18n();

const fileInput = ref<HTMLInputElement | null>(null);

const KIND_VARIANT: Record<ArtifactKind, "info" | "warning" | "default"> = {
  sourcemap: "info",
  proguard: "warning",
  dsym: "default",
};

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

function pickFile() {
  fileInput.value?.click();
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const buf = await file.arrayBuffer();
  emit("upload", {
    kind: "sourcemap",
    name: file.name,
    content: bufferToBase64(buf),
  });
  input.value = ""; // allow re-selecting the same file
}

const columns = computed<DataTableColumns<ReleaseArtifact>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.artifact.col.name"), caption: t("monitoring.errorTracking.artifact.colSub.name") }),
    key: "name",
    minWidth: 300,
    render: (row) => h("span", { style: { fontFamily: "Inter, monospace" } }, row.name),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.artifact.col.kind"), caption: t("monitoring.errorTracking.artifact.colSub.kind") }),
    key: "kind",
    width: 130,
    render: (row) => h(TfoBadge, { variant: KIND_VARIANT[row.kind] }, { default: () => t(`monitoring.errorTracking.artifact.kind.${row.kind}`) }),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.artifact.col.debugId"), caption: t("monitoring.errorTracking.artifact.colSub.debugId") }),
    key: "debugId",
    width: 200,
    render: (row) =>
      row.debugId
        ? h("span", { style: { fontFamily: "Inter, monospace", fontSize: "11px" } }, row.debugId)
        : h("span", { style: { color: "#94a3b8" } }, "—"),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.artifact.col.size"), caption: t("monitoring.errorTracking.artifact.colSub.size") }),
    key: "sizeBytes",
    width: 120,
    align: "right",
    sorter: (a, b) => a.sizeBytes - b.sizeBytes,
    render: (row) => h("span", { style: { fontVariantNumeric: "tabular-nums" } }, formatBytes(row.sizeBytes)),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.artifact.col.uploaded"), caption: t("monitoring.errorTracking.artifact.colSub.uploaded") }),
    key: "uploadedAt",
    width: 180,
    sorter: (a, b) => (a.uploadedAt || "").localeCompare(b.uploadedAt || ""),
    render: (row) => timeCell(row.uploadedAt),
  },
]);

const rowKey = (row: ReleaseArtifact) => row.id;
const scrollX = 930;
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.artifact.title')"
    icon="carbon:map"
  >
    <template #actions>
      <TfoButton
        variant="primary"
        size="sm"
        :loading="uploading"
        @click="pickFile"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:upload" />
        </template>
        {{ t('monitoring.errorTracking.artifact.upload') }}
      </TfoButton>
      <input
        ref="fileInput"
        type="file"
        accept=".map,application/json"
        class="et-hidden-input"
        @change="onFileChange"
      />
    </template>

    <TfoDataTable
      :title="t('monitoring.errorTracking.artifact.tableTitle')"
      :subtitle="t('monitoring.errorTracking.artifact.tableSubtitle')"
      icon="carbon:map"
      show-count
      :count-label="t('monitoring.errorTracking.artifact.countLabel')"
      searchable
      :search-placeholder="t('monitoring.errorTracking.artifact.searchPlaceholder')"
      exportable
      :export-filename="getExportFilename('release-artifacts')"
      :columns="columns"
      :data="artifacts"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="scrollX"
      size="small"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/error-tracking/releases.scss"></style>
