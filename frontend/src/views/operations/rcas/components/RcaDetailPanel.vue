<script setup lang="ts">
// RcaDetailPanel — right panel for a selected Root Cause Analysis (RCA) report: stats (status,
// type, model, generated), incident context, full analysis content in a
// TfoDescBox, and footer linking to the incident + postmortem.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoDescBox,
  TfoMarkdownView,
  TfoButton,
  TfoSectionLabel,
} from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { RcaRow } from "../useRcasData";

const props = defineProps<{
  rca: RcaRow | null;
  content: string | null;
  loading?: boolean;
}>();

const { t } = useI18n();
const router = useRouter();
const layoutStore = useLayoutStore();

type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

const detailStats = computed<Array<{ icon: string; accent: Accent; label: string; value: string }>>(() => {
  const r = props.rca;
  if (!r) return [];
  const statusAccent: Accent =
    r.status === "completed"
      ? "success"
      : r.status === "failed"
        ? "error"
        : "warning";
  return [
    { icon: "carbon:status", accent: statusAccent, label: t("operations.rcas.detail.status"), value: t(`operations.rcas.status.${r.status}`) },
    { icon: "carbon:flow", accent: "info", label: t("operations.rcas.detail.type"), value: t(`operations.rcas.type.${r.analysisType}`) },
    { icon: "carbon:chip", accent: "primary", label: t("operations.rcas.detail.model"), value: r.model ?? "—" },
    { icon: "carbon:time", accent: "default", label: t("operations.rcas.detail.generated"), value: r.generatedAt ? new Date(r.generatedAt).toLocaleString() : "—" },
  ];
});

function openIncident() {
  layoutStore.toggleDetailPanel(false);
  // Query hint — the incidents page can auto-select this incident.
  void router.push({
    path: "/operations/incidents",
    query: { incidentId: props.rca?.incidentId },
  });
}

function openPostmortem() {
  if (!props.rca) return;
  layoutStore.toggleDetailPanel(false);
  void router.push("/operations/postmortems");
}

function closeDetail() {
  layoutStore.toggleDetailPanel(false);
}
</script>

<template>
  <TfoDetailPanel
    :title="rca?.incidentTitle ?? t('operations.rcas.detail.title')"
    icon="carbon:ai-status"
    :loading="loading"
  >
    <template #title-extra>
      <span :title="rca?.incidentId">incident {{ (rca?.incidentId ?? '').slice(0, 8) }}</span>
    </template>

    <template
      v-if="rca"
      #stats
    >
      <TfoStatCard
        v-for="(s, i) in detailStats"
        :key="i"
        v-bind="s"
        size="small"
      />
    </template>

    <template v-if="rca">
      <!-- Error banner for failed analyses -->
      <div
        v-if="rca.status === 'failed' && rca.error"
        class="rca-error-banner"
      >
        <TfoIcon icon="carbon:warning" :size="16" />
        <span class="mono">{{ rca.error }}</span>
      </div>

      <!-- Full analysis content -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:document"
          :label="t('operations.rcas.detail.analysis')"
        />
        <TfoSpinner
          v-if="loading"
          size="small"
          :label="t('operations.rcas.detail.loading')"
        />
        <TfoMarkdownView
          v-else-if="content"
          :source="content"
          :max-height="560"
        />
        <p
          v-else
          class="text-[13px] opacity-60 m-0"
        >
          {{ t('operations.rcas.detail.noContent') }}
        </p>
      </div>
    </template>

    <template
      v-if="rca"
      #foot
    >
      <TfoButton
        variant="secondary"
        size="sm"
        @click="openIncident"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:events" :size="14" />
        </template>
        {{ t('operations.rcas.detail.openIncident') }}
      </TfoButton>
      <TfoButton
        variant="secondary"
        size="sm"
        @click="openPostmortem"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:document" :size="14" />
        </template>
        {{ t('operations.rcas.detail.openPostmortem') }}
      </TfoButton>
      <TfoButton
        variant="ghost"
        size="sm"
        @click="closeDetail"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="14" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss">
.detail-section {
  margin-top: 16px;
}

.section-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-tertiary);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.rca-error-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.08);
  color: #ef4444;
  font-size: 0.8125rem;

  .mono {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    word-break: break-all;
  }
}
</style>
