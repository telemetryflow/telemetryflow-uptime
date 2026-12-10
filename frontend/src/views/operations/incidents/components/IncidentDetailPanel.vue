<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// IncidentDetailPanel — right-side drawer for a selected incident. Shows
// severity/status/value/duration stat tiles, incident metadata + labels, and
// the alert's trend SNAPSHOT image (fetched via the JWT-gated snapshot endpoint,
// with a generated inline sparkline fallback so the panel is never blank).
import { ref, computed, watch, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoHistoryTimelineEvents,
  TfoButton,
  TfoIcon,
  TfoSelect,
  TfoTextInput,
  TfoSpinner,
  TfoSectionLabel,
  TfoChart,
  buildAlertTrendOption,
} from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import type { TimelineEvent } from "@/platform";
import TfoDescBox from "@/platform/components/detail/TfoDescBox.vue";
import TfoMarkdownView from "@/platform/components/detail/TfoMarkdownView.vue";
import IncidentAiChatbox from "./IncidentAiChatbox.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useRouter } from "vue-router";
import { alertingApi } from "@/api/alerting";
import type { RcaAnalysis, Postmortem } from "@/api/alerting";
import { formatTimestamp } from "@/utils/format";
import { severityColor, severityAccent } from "@/utils/severity";
import type { Alert } from "@/types";
import { formatIncidentDuration, incidentSource } from "../useIncidentsData";

const props = defineProps<{ incident: Alert | null }>();

const emit = defineEmits<{
  acknowledge: [id: string];
  resolve: [id: string];
  silence: [id: string, until: Date, reason?: string];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

// ── Silence dialog state ──
const showSilenceModal = ref(false);
const silenceHours = ref(2);
const silenceReason = ref("");
const silenceDurationOptions = [
  { label: t("operations.incidents.silence.30m"), value: 0.5 },
  { label: t("operations.incidents.silence.1h"), value: 1 },
  { label: t("operations.incidents.silence.2h"), value: 2 },
  { label: t("operations.incidents.silence.4h"), value: 4 },
  { label: t("operations.incidents.silence.24h"), value: 24 },
];

function confirmSilence() {
  if (!props.incident) return;
  const until = new Date(Date.now() + silenceHours.value * 3_600_000);
  emit("silence", props.incident.id, until, silenceReason.value || undefined);
  showSilenceModal.value = false;
  silenceReason.value = "";
}


type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

const snapshotUri = ref<string | null>(null);
const snapshotLoading = ref(false);
const snapshotRegenerating = ref(false);

/** Fetch the snapshot data URI for an incident into `snapshotUri`. */
async function loadSnapshot(id: string) {
  snapshotLoading.value = true;
  try {
    snapshotUri.value = await alertingApi.fetchSnapshotDataUri(id);
  } catch {
    snapshotUri.value = null;
  } finally {
    snapshotLoading.value = false;
  }
}

/** Force the backend to re-render the snapshot artifact, then re-fetch it. */
async function regenerateSnapshot() {
  const id = props.incident?.id;
  if (!id || snapshotRegenerating.value) return;
  snapshotRegenerating.value = true;
  try {
    await alertingApi.regenerateSnapshot(id);
    await loadSnapshot(id);
  } finally {
    snapshotRegenerating.value = false;
  }
}

// ── Root Cause Analysis (RCA) state ──
const rca = ref<RcaAnalysis | null>(null);
const rcaLoading = ref(false);
let rcaPollTimer: ReturnType<typeof setTimeout> | null = null;
let rcaPollAttempts = 0;
const RCA_POLL_INTERVAL_MS = 2000;
const RCA_MAX_POLL_ATTEMPTS = 10;

function stopRcaPolling() {
  if (rcaPollTimer) {
    clearTimeout(rcaPollTimer);
    rcaPollTimer = null;
  }
  rcaPollAttempts = 0;
}

// ── Auto-drafted postmortem (linked to this incident) ──
const router = useRouter();
const postmortem = ref<Postmortem | null>(null);

async function loadPostmortem(id: string) {
  try {
    postmortem.value = await alertingApi.getIncidentPostmortem(id);
  } catch {
    postmortem.value = null;
  }
}

const creatingPostmortem = ref(false);

async function handleCreatePostmortem() {
  const id = props.incident?.id;
  if (!id || creatingPostmortem.value) return;
  creatingPostmortem.value = true;
  try {
    const pm = await alertingApi.createPostmortem(id);
    if (pm) postmortem.value = pm;
  } finally {
    creatingPostmortem.value = false;
  }
}

function openPostmortem() {
  // Deep-link to the exact document when we have it (the list page opens
  // it directly); plain list otherwise.
  if (postmortem.value?.id) {
    router.push(`/operations/postmortems/${postmortem.value.id}`);
  } else {
    router.push("/operations/postmortems");
  }
}

/** Chatbox saved a conversation as an RCA — reload the section state. */
function handleRcaSaved() {
  const id = props.incident?.id;
  if (id) void loadRca(id);
}

async function loadRca(id: string) {
  rcaLoading.value = true;
  try {
    rca.value = await alertingApi.getRca(id);
  } catch {
    rca.value = null;
  } finally {
    rcaLoading.value = false;
  }
  if (rca.value?.status === "generating") startRcaPolling(id);
}

function startRcaPolling(id: string) {
  stopRcaPolling();
  rcaPollTimer = setTimeout(async () => {
    rca.value = await alertingApi.getRca(id);
    rcaPollAttempts += 1;
    if (rca.value?.status === "generating" && rcaPollAttempts < RCA_MAX_POLL_ATTEMPTS) {
      startRcaPolling(id);
    } else {
      rcaPollAttempts = 0;
      // RCA just completed → pull its content into the linked postmortem
      // (rootCause) so the two documents stay connected, then refresh the
      // panel's postmortem reference.
      if (rca.value?.status === "completed" && postmortem.value) {
        const synced = await alertingApi.syncPostmortemRca(postmortem.value.id);
        if (synced) postmortem.value = synced;
      }
    }
  }, RCA_POLL_INTERVAL_MS);
}

/** Generate RCA — triggers backend generation then polls until completion. */
async function requestGenerateRca() {
  const id = props.incident?.id;
  if (!id) return;
  stopRcaPolling();
  rca.value = await alertingApi.generateRca(id);
  if (rca.value.status === "generating") startRcaPolling(id);
}

// Fetch the real snapshot SVG + RCA whenever the incident changes.
watch(
  () => props.incident?.id,
  async (id) => {
    snapshotUri.value = null;
    rca.value = null;
    postmortem.value = null;
    stopRcaPolling();
    if (!id) return;
    void loadSnapshot(id);
    void loadRca(id);
    void loadPostmortem(id);
  },
  { immediate: true },
);

onUnmounted(stopRcaPolling);

const accentColor = computed(() => severityColor(props.incident?.severity));

// Trend snapshot fallback (rendered when the live SVG artifact is unavailable):
// a proper TFO chart with time x-axis, value y-axis, the value line, and a
// labeled threshold reference line. The option is produced by the REUSABLE
// `buildAlertTrendOption` builder (@/platform) so any module can draw the same
// alert/incident trend consistently.
const fallbackUnit = computed(() => props.incident?.labels?.unit ?? "");

const fallbackTrendOption = computed(() => {
  const a = props.incident;
  if (!a) return {};
  return buildAlertTrendOption(a, {
    unit: fallbackUnit.value,
    accentColor: accentColor.value,
    valueLabel: t("operations.incidents.detail.snapshotValue"),
    thresholdLabel: t("operations.incidents.detail.snapshotThreshold"),
  });
});

const detailStats = computed(() => {
  const a = props.incident;
  if (!a) return [];
  return [
    { icon: "carbon:warning-alt", accent: severityAccent(a.severity) as Accent, valueColor: severityColor(a.severity), label: t("operations.incidents.table.severity.title"), value: a.severity },
    { icon: "carbon:status", accent: (a.status === "firing" ? "error" : a.status === "resolved" ? "success" : "warning") as Accent, valueColor: a.status === "firing" ? "#ef4444" : a.status === "resolved" ? "#22c55e" : "#f59e0b", label: t("operations.incidents.table.status.title"), value: a.status },
    { icon: "carbon:chart-line", accent: "info" as Accent, valueColor: "#3b82f6", label: t("operations.incidents.table.value.title"), value: a.value.toFixed(2) },
    { icon: "carbon:timer", accent: "info" as Accent, valueColor: "#8b5cf6", label: t("operations.incidents.table.duration.title"), value: formatIncidentDuration(a) },
  ];
});

const detailItems = computed<ColorKeyValueRow[]>(() => {
  const a = props.incident;
  if (!a) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("operations.incidents.detail.rule"), value: a.ruleName, icon: "carbon:rule", iconColor: "#6366f1" },
    { key: t("operations.incidents.detail.resource"), value: incidentSource(a), icon: "carbon:bare-metal-server", iconColor: "#8b5cf6" },
    { key: t("operations.incidents.table.severity.title"), value: a.severity, icon: "carbon:warning-alt", iconColor: severityColor(a.severity), valueColor: severityColor(a.severity) },
  ];
  if (a.priority) items.push({ key: t("operations.incidents.detail.priority"), value: a.priority, icon: "carbon:priority-high", iconColor: "#f59e0b" });
  items.push(
    { key: t("operations.incidents.table.value.title"), value: a.value.toFixed(4), icon: "carbon:chart-line", iconColor: "#3b82f6", mono: true },
    { key: t("operations.incidents.detail.started"), value: formatTimestamp(a.startsAt), icon: "carbon:time", iconColor: "#94a3b8" },
    { key: t("operations.incidents.table.duration.title"), value: formatIncidentDuration(a), icon: "carbon:timer", iconColor: "#8b5cf6" },
  );
  if (a.endsAt) items.push({ key: t("operations.incidents.detail.ended"), value: formatTimestamp(a.endsAt), icon: "carbon:time", iconColor: "#22c55e" });
  for (const [k, v] of Object.entries(a.labels || {})) items.push({ key: k, value: v, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true });
  return items;
});

const detailEvents = computed<TimelineEvent[]>(() => {
  const a = props.incident;
  if (!a) return [];
  const events: TimelineEvent[] = [
    { timestamp: new Date(a.startsAt).toISOString(), type: "error", message: t("operations.incidents.events.triggered", { value: a.value.toFixed(2) }), source: incidentSource(a) },
  ];
  if (a.annotations?.acknowledgedAt) events.push({ timestamp: a.annotations.acknowledgedAt, type: "info", message: t("operations.incidents.events.acknowledged") });
  if (a.endsAt) events.push({ timestamp: new Date(a.endsAt).toISOString(), type: "success", message: t("operations.incidents.events.resolved") });
  if (postmortem.value) events.push({ timestamp: new Date(postmortem.value.createdAt).toISOString(), type: "info", message: t("operations.incidents.events.postmortemDrafted") });
  return events;
});

function closeDetail() {
  layoutStore.toggleDetailPanel(false);
}
</script>

<template>
  <TfoDetailPanel
    :title="t('operations.incidents.detail.title')"
    icon="carbon:warning-alt"
  >
    <template
      v-if="incident"
      #stats
    >
      <TfoStatCard
        v-for="(s, i) in detailStats"
        :key="i"
        v-bind="s"
        size="small"
      />
    </template>
    <template
      v-if="incident"
      #default
    >
      <!-- Snapshot: real SVG artifact when available, generated sparkline otherwise -->
      <div class="mb-4">
        <TfoSectionLabel
          :label="t('operations.incidents.detail.snapshot')"
          icon="carbon:image"
        >
          <template #actions>
            <TfoButton
              variant="ghost"
              size="sm"
              :disabled="snapshotRegenerating || snapshotLoading"
              @click="regenerateSnapshot"
            >
              <template #icon-left>
                <TfoIcon
                  icon="carbon:renew"
                  :size="14"
                />
              </template>
              {{ snapshotRegenerating
                ? t('operations.incidents.detail.snapshotRegenerating')
                : t('operations.incidents.detail.regenerateSnapshot') }}
            </TfoButton>
          </template>
        </TfoSectionLabel>
        <TfoSpinner
          v-if="snapshotLoading && !snapshotUri"
          size="small"
          :label="t('operations.incidents.detail.snapshotLoading')"
        />
        <img
          v-else-if="snapshotUri"
          :src="snapshotUri"
          :alt="t('operations.incidents.detail.snapshot')"
          style="width: 100%; height: auto; border-radius: 8px"
        />
        <template v-else>
          <TfoChart
            :option="fallbackTrendOption"
            :height="CHART_HEIGHT_MINI"
            :unit="fallbackUnit"
            :show-query-bar="false"
            :show-time-badge="false"
            compact
          />
          <p class="text-[12px] opacity-60 m-0 mt-1 text-center">
            {{ t('operations.incidents.detail.snapshotEstimated') }}
          </p>
        </template>
      </div>

      <TfoKeyValueColor
        :title="t('operations.incidents.detail.information')"
        icon="carbon:information"
        :rows="detailItems"
      />

      <!-- Root Cause Analysis (RCA): none → generate, generating → spinner, failed → retry,
           completed → markdown content (pre-wrap; no markdown renderer in platform).
           AI Chatbox below the title helps analyze the incident live. -->
      <div class="mt-4 mb-4">
        <TfoSectionLabel
          :label="t('operations.incidents.rca.title')"
          icon="carbon:ai-status"
        />

        <IncidentAiChatbox
          :incident-id="incident.id"
          :incident-title="incident.ruleName"
          :margin-top="6"
          @saved="handleRcaSaved"
        />

        <TfoSpinner
          v-if="rcaLoading"
          size="small"
          :label="t('operations.incidents.rca.loading')"
        />

        <div
          v-else-if="!rca || rca.status === 'none'"
          class="flex flex-col gap-2 items-start"
        >
          <p class="text-[13px] opacity-70 m-0">
            {{ t('operations.incidents.rca.none') }}
          </p>
          <TfoButton
            variant="primary"
            size="sm"
            @click="requestGenerateRca"
          >
            <TfoIcon
              icon="carbon:ai-status"
              :size="14"
            />
            {{ t('operations.incidents.rca.generate') }}
          </TfoButton>
        </div>

        <div v-else-if="rca.status === 'generating'">
          <TfoSpinner
            size="small"
            :label="t('operations.incidents.rca.generating')"
          />
        </div>

        <div
          v-else-if="rca.status === 'failed'"
          class="flex flex-col gap-2 items-start"
        >
          <p
            class="text-[13px] m-0"
            style="color: #ef4444"
          >
            {{ t('operations.incidents.rca.failed') }}
          </p>
          <!-- WHY it failed (e.g. LLM auth error) — without this the panel
               reads as "empty/broken" instead of a config problem. -->
          <p
            v-if="rca.error"
            class="text-[12px] m-0"
            style="color: #ef4444; opacity: 0.8; font-family: var(--font-mono)"
          >
            {{ rca.error }}
          </p>
          <TfoButton
            variant="secondary"
            size="sm"
            @click="requestGenerateRca"
          >
            <TfoIcon
              icon="carbon:renew"
              :size="14"
            />
            {{ t('operations.incidents.rca.retry') }}
          </TfoButton>
        </div>

        <template v-else>
          <!-- Analysis meta (type · model · generated) -->
          <p
            v-if="rca.analysisType || rca.model || rca.generatedAt"
            class="text-[12px] opacity-60 m-0 mb-2"
          >
            <template v-if="rca.analysisType">
              {{ rca.analysisType }}
            </template>
            <template v-if="rca.analysisType && rca.model">
              ·
            </template>
            <template v-if="rca.model">
              {{ rca.model }}
            </template>
            <template v-if="(rca.analysisType || rca.model) && rca.generatedAt">
              ·
            </template>
            <template v-if="rca.generatedAt">
              {{ formatTimestamp(rca.generatedAt) }}
            </template>
          </p>

          <!-- Content viewer — TfoMarkdownView (tab-rails Markdown ↔ Raw,
               GFM + mermaid diagrams, read-only bordered panes) -->
          <TfoMarkdownView
            :source="rca.content ?? ''"
            :max-height="520"
          />
        </template>
      </div>

      <!-- Auto-drafted postmortem: appears once the incident has resolved past
           the drafting threshold. Deep-links to the Postmortems review page. -->
      <div
        v-if="postmortem"
        class="mt-4 mb-4"
      >
        <TfoSectionLabel
          :label="t('operations.incidents.postmortem.title')"
          icon="carbon:document"
        />
        <div class="pm-notice">
          <p class="pm-notice__text">
            {{ t('operations.incidents.postmortem.drafted', { status: postmortem.status }) }}
          </p>
          <TfoButton
            variant="secondary"
            size="sm"
            @click="openPostmortem"
          >
            <template #icon-left>
              <TfoIcon
                icon="carbon:arrow-right"
                :size="14"
              />
            </template>
            {{ t('operations.incidents.postmortem.view') }}
          </TfoButton>
        </div>
      </div>

      <!-- No postmortem yet: create the draft directly from the incident -->
      <div
        v-else-if="incident.status === 'resolved'"
        class="mt-4 mb-4"
      >
        <TfoSectionLabel
          :label="t('operations.incidents.postmortem.title')"
          icon="carbon:document"
        />
        <div class="pm-notice">
          <p class="pm-notice__text">
            {{ t('operations.incidents.postmortem.noneYet') }}
          </p>
          <TfoButton
            variant="secondary"
            size="sm"
            :loading="creatingPostmortem"
            @click="handleCreatePostmortem"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:add" :size="14" />
            </template>
            {{ t('operations.incidents.postmortem.createDraft') }}
          </TfoButton>
        </div>
      </div>

      <!-- Event History section header + timeline -->
      <div class="mt-4">
        <TfoSectionLabel
          :label="t('operations.incidents.detail.eventHistory')"
          icon="carbon:history"
        />
        <TfoHistoryTimelineEvents
          :events="detailEvents"
          :title="t('operations.incidents.detail.timeline')"
        />
      </div>
    </template>
    <template
      v-if="incident"
      #foot
    >
      <div class="tfo-modal-footer">
        <TfoButton
          v-if="incident.status === 'firing'"
          variant="primary"
          size="sm"
          @click="emit('acknowledge', incident.id)"
        >
        <template #icon-left>
          <TfoIcon icon="carbon:user-follow" :size="14" />
        </template>
          {{ t('operations.incidents.actions.acknowledge') }}
        </TfoButton>
        <TfoButton
          v-if="incident.status !== 'resolved'"
          variant="secondary"
          size="sm"
          @click="showSilenceModal = true"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:volume-mute" :size="14" />
          </template>
          {{ t('operations.incidents.actions.silence') }}
        </TfoButton>
        <TfoButton
          v-if="incident.status !== 'resolved'"
          variant="danger"
          size="sm"
          @click="emit('resolve', incident.id)"
        >
        <template #icon-left>
          <TfoIcon icon="carbon:checkmark" :size="14" />
        </template>
          {{ t('operations.incidents.actions.resolve') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="closeDetail"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" :size="14" />
          </template>
          {{ t('operations.incidents.actions.close') }}
        </TfoButton>
      </div>
    </template>

    <!-- Silence dialog — duration + reason -->
    <n-modal
      v-model:show="showSilenceModal"
      preset="card"
      :title="t('operations.incidents.silence.title')"
      :style="{ maxWidth: '480px', width: '95vw' }"
    >
      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-medium flex items-center gap-1.5">
            <TfoIcon
              icon="carbon:timer"
              :size="16"
            />
            {{ t('operations.incidents.silence.duration') }}
          </label>
          <TfoSelect
            v-model:value="silenceHours"
            :options="silenceDurationOptions"
            size="large"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-medium flex items-center gap-1.5">
            <TfoIcon
              icon="carbon:chat"
              :size="16"
            />
            {{ t('operations.incidents.silence.reason') }}
          </label>
          <TfoTextInput
            v-model:value="silenceReason"
            :placeholder="t('operations.incidents.silence.reasonPlaceholder')"
            size="large"
          />
        </div>
      </div>
      <template #footer>
        <div class="tfo-modal-footer">
          <TfoButton
            variant="ghost"
            size="sm"
            @click="showSilenceModal = false"
          >
            {{ t('common.cancel') }}
          </TfoButton>
          <TfoButton
            variant="secondary"
            size="sm"
            @click="confirmSilence"
          >
            {{ t('operations.incidents.actions.silence') }}
          </TfoButton>
        </div>
      </template>
    </n-modal>
  </TfoDetailPanel>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/operations/incidents/IncidentDetailPanel.scss"></style>
