<script setup lang="ts">
// PostmortemDetailPanel — right-side drawer editor for a selected postmortem,
// aligned with how a real incident postmortem works. Vertical-tab form
// (Summary / Source / Details / Action Items / Timeline / RCA):
//  • Summary   — title, executive summary + authorship/severity meta.
//  • Source    — linkage back to the originating incident/alert (incident id,
//                severity, alert fingerprint + source query) so the reader can
//                trace "this postmortem came from THIS alert", plus Raw JSON.
//  • Details   — impact, detection method, response/remediation, lessons.
//  • Actions   — corrective follow-ups with owner + due date + done state.
//  • Timeline  — captured incident events merged with the report lifecycle.
//  • RCA       — root cause synced from the incident.
// Published documents are locked from content edits (by design); the footer
// offers Unpublish → in_review to revise. Lifecycle actions live in the footer.
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoHistoryTimelineEvents,
  TfoButton,
  TfoIcon,
  TfoTextInput,
  TfoDatePicker,
  TfoVerticalTabs,
  TfoSectionLabel,
  TfoKeyValueColor,
  TfoRawJsonSection,
} from "@/platform";
import type { TimelineEvent, ColorKeyValueRow } from "@/platform";
import TfoMarkdownView from "@/platform/components/detail/TfoMarkdownView.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useRouter } from "vue-router";
import { formatTimestamp } from "@/utils/format";
import type {
  Postmortem,
  PostmortemActionItem,
  PostmortemPatch,
} from "@/api/alerting";

const props = defineProps<{
  postmortem: Postmortem | null;
}>();

const emit = defineEmits<{
  save: [id: string, patch: PostmortemPatch];
  submit: [id: string];
  publish: [id: string];
  unpublish: [id: string];
  "sync-rca": [id: string];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();
const router = useRouter();

/** Published postmortems are locked from content edits (by design). */
const locked = computed(() => props.postmortem?.status === "published");

/** Deep-link to this incident's RCA report on the RCA Reports page. */
function viewRcaReport() {
  if (!props.postmortem) return;
  layoutStore.toggleDetailPanel(false);
  void router.push({
    path: "/operations/rcas",
    query: { incidentId: props.postmortem.incidentId },
  });
}

// ── Editable form state (reset whenever the selection changes) ──
const activeTab = ref("summary");
const formTitle = ref("");
const formSummary = ref("");
const formImpact = ref("");
const formDetection = ref("");
const formResponse = ref("");
const formLessons = ref("");
const formActionItems = ref<PostmortemActionItem[]>([]);
const newItemDescription = ref("");
const newItemOwner = ref("");
const newItemDueDate = ref("");

watch(
  () => props.postmortem?.id,
  (id) => {
    const pm = props.postmortem;
    activeTab.value = "summary";
    newItemDescription.value = "";
    newItemOwner.value = "";
    newItemDueDate.value = "";
    if (!pm || pm.id !== id) return;
    formTitle.value = pm.title;
    formSummary.value = pm.summary ?? "";
    formImpact.value = pm.impact ?? "";
    formDetection.value = pm.detection ?? "";
    formResponse.value = pm.response ?? "";
    formLessons.value = pm.lessonsLearned ?? "";
    formActionItems.value = (pm.actionItems ?? []).map((a) => ({ ...a }));
  },
  { immediate: true },
);

function buildPatch(): PostmortemPatch {
  return {
    title: formTitle.value,
    summary: formSummary.value,
    impact: formImpact.value,
    detection: formDetection.value,
    response: formResponse.value,
    lessonsLearned: formLessons.value,
    actionItems: formActionItems.value.map((a) => ({ ...a })),
  };
}

function handleSave() {
  if (!props.postmortem) return;
  emit("save", props.postmortem.id, buildPatch());
}

// ── Action items (add / remove / toggle) ──
function addActionItem() {
  const description = newItemDescription.value.trim();
  if (!description) return;
  formActionItems.value = [
    ...formActionItems.value,
    {
      id: `new-${Date.now()}`,
      description,
      status: "open",
      ...(newItemOwner.value.trim() ? { assignee: newItemOwner.value.trim() } : {}),
      ...(newItemDueDate.value.trim() ? { dueDate: newItemDueDate.value.trim() } : {}),
    },
  ];
  newItemDescription.value = "";
  newItemOwner.value = "";
  newItemDueDate.value = "";
}
function removeActionItem(id: string) {
  formActionItems.value = formActionItems.value.filter((a) => a.id !== id);
}
function toggleActionItem(id: string) {
  formActionItems.value = formActionItems.value.map((a) =>
    a.id === id ? { ...a, status: a.status === "done" ? "open" : "done" } : a,
  );
}

// ── Stats tiles ──
type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

function statusVariant(status: Postmortem["status"]) {
  return status === "published" ? "success" : status === "in_review" ? "warning" : "default";
}
function statusLabel(status: Postmortem["status"]) {
  if (status === "in_review") return t("operations.postmortems.status.inReview");
  if (status === "published") return t("operations.postmortems.status.published");
  return t("operations.postmortems.status.draft");
}

const detailStats = computed(() => {
  const pm = props.postmortem;
  if (!pm) return [];
  return [
    { icon: "carbon:status", accent: (statusVariant(pm.status) === "default" ? "info" : statusVariant(pm.status)) as Accent, label: t("operations.postmortems.detail.stats.status"), value: statusLabel(pm.status) },
    { icon: "carbon:list-checked", accent: "primary" as Accent, valueColor: "#6366f1", label: t("operations.postmortems.detail.stats.actionItems"), value: `${pm.actionItems.filter((a) => a.status === "done").length}/${pm.actionItems.length}` },
    { icon: "carbon:time", accent: "info" as Accent, label: t("operations.postmortems.detail.stats.created"), value: formatTimestamp(pm.createdAt), format: "none" as const },
    { icon: "carbon:recently-viewed", accent: "info" as Accent, label: t("operations.postmortems.detail.stats.updated"), value: formatTimestamp(pm.updatedAt), format: "none" as const },
  ];
});

// ── Status banner tint (draft / in_review / published) ──
const bannerTint = computed(() => {
  const s = props.postmortem?.status;
  if (s === "published") return "#22c55e";
  if (s === "in_review") return "#f59e0b";
  return "#3b82f6";
});
const bannerStyle = computed(() => ({
  backgroundColor: bannerTint.value + "14",
  color: bannerTint.value,
  borderColor: bannerTint.value + "33",
}));

// ── Summary meta (authorship + severity + timestamps) ──
const metaRows = computed<ColorKeyValueRow[]>(() => {
  const pm = props.postmortem;
  if (!pm) return [];
  const rows: ColorKeyValueRow[] = [];
  if (pm.severity)
    rows.push({ key: t("operations.postmortems.detail.meta.severity"), value: pm.severity, icon: "carbon:warning-alt", iconColor: "#f59e0b" });
  if (pm.createdBy)
    rows.push({ key: t("operations.postmortems.detail.meta.author"), value: pm.createdBy, icon: "carbon:user", iconColor: "#6366f1", mono: true, slot: "author" });
  if (pm.reviewedBy)
    rows.push({ key: t("operations.postmortems.detail.meta.reviewer"), value: pm.reviewedBy, icon: "carbon:user-certification", iconColor: "#22c55e", mono: true, slot: "reviewer" });
  rows.push({ key: t("operations.postmortems.detail.meta.created"), value: formatTimestamp(pm.createdAt), icon: "carbon:time", iconColor: "#3b82f6", mono: true });
  rows.push({ key: t("operations.postmortems.detail.meta.updated"), value: formatTimestamp(pm.updatedAt), icon: "carbon:recently-viewed", iconColor: "#3b82f6", mono: true });
  if (pm.submittedAt)
    rows.push({ key: t("operations.postmortems.detail.meta.submitted"), value: formatTimestamp(pm.submittedAt), icon: "carbon:in-progress", iconColor: "#f59e0b", mono: true });
  if (pm.publishedAt)
    rows.push({ key: t("operations.postmortems.detail.meta.published"), value: formatTimestamp(pm.publishedAt), icon: "carbon:document-checked", iconColor: "#22c55e", mono: true });
  return rows;
});

// ── Source / linkage rows (originating incident + alert fingerprint) ──
const sourceRows = computed<ColorKeyValueRow[]>(() => {
  const pm = props.postmortem;
  if (!pm) return [];
  const rows: ColorKeyValueRow[] = [];
  rows.push({ key: t("operations.postmortems.detail.source.incident"), value: pm.incidentTitle || pm.incidentId, icon: "carbon:incident", iconColor: "#ef4444" });
  if (pm.incidentId)
    rows.push({ key: t("operations.postmortems.detail.source.incidentId"), value: pm.incidentId, icon: "carbon:id", iconColor: "#6366f1", mono: true });
  if (pm.severity)
    rows.push({ key: t("operations.postmortems.detail.source.severity"), value: pm.severity, icon: "carbon:warning-alt", iconColor: "#f59e0b" });
  if (pm.sourceAlertFingerprint)
    rows.push({ key: t("operations.postmortems.detail.source.fingerprint"), value: pm.sourceAlertFingerprint, icon: "carbon:fingerprint-recognition", iconColor: "#8b5cf6", mono: true });
  if (pm.sourceQuery)
    rows.push({ key: t("operations.postmortems.detail.source.query"), value: pm.sourceQuery, icon: "carbon:search", iconColor: "#0ea5e9", mono: true });
  if (pm.sourceQueryLanguage)
    rows.push({ key: t("operations.postmortems.detail.source.queryLanguage"), value: pm.sourceQueryLanguage.toUpperCase(), icon: "carbon:code", iconColor: "#0ea5e9", mono: true });
  return rows;
});

// ── Event history (source of truth) ──
function classifyTimelineEvent(event: string): TimelineEvent["type"] {
  const e = event.toLowerCase();
  if (e.includes("resolved")) return "success";
  if (e.includes("fired") || e.includes("peak")) return "error";
  if (e.includes("acknowledged")) return "warning";
  if (e.includes("rca") || e.includes("root cause")) return "info";
  return "info";
}

const timelineEvents = computed<TimelineEvent[]>(() => {
  const pm = props.postmortem;
  if (!pm) return [];
  const events: TimelineEvent[] = [];

  for (const entry of pm.timeline ?? []) {
    events.push({
      timestamp: new Date(entry.ts).toISOString(),
      type: classifyTimelineEvent(entry.event),
      message: entry.event,
    });
  }

  events.push({
    timestamp: new Date(pm.createdAt).toISOString(),
    type: "info",
    message: t("operations.postmortems.events.created"),
  });
  if (pm.submittedAt)
    events.push({
      timestamp: new Date(pm.submittedAt).toISOString(),
      type: "warning",
      message: t("operations.postmortems.events.submitted"),
    });
  if (pm.publishedAt)
    events.push({
      timestamp: new Date(pm.publishedAt).toISOString(),
      type: "success",
      message: t("operations.postmortems.events.published"),
    });

  events.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return events;
});

const formTabs = computed(() => [
  { key: "summary", label: t("operations.postmortems.detail.tabs.summary"), icon: "carbon:document" },
  { key: "source", label: t("operations.postmortems.detail.tabs.source"), icon: "carbon:link" },
  { key: "details", label: t("operations.postmortems.detail.tabs.details"), icon: "carbon:list-boxes" },
  { key: "actionItems", label: t("operations.postmortems.detail.tabs.actionItems"), icon: "carbon:list-checked" },
  { key: "timeline", label: t("operations.postmortems.detail.tabs.timeline"), icon: "carbon:event-schedule" },
  { key: "rca", label: t("operations.postmortems.detail.tabs.rca"), icon: "carbon:ai-status" },
]);

const tabDescriptions = computed<Record<string, string>>(() => ({
  summary: t("operations.postmortems.detail.tabDescriptions.summary"),
  source: t("operations.postmortems.detail.tabDescriptions.source"),
  details: t("operations.postmortems.detail.tabDescriptions.details"),
  actionItems: t("operations.postmortems.detail.tabDescriptions.actionItems"),
  timeline: t("operations.postmortems.detail.tabDescriptions.timeline"),
  rca: t("operations.postmortems.detail.tabDescriptions.rca"),
}));

/**
 * Author / reviewer may arrive as an opaque UUID rather than a display name.
 * We never fabricate a human name — instead a UUID-looking value is shown
 * monospace + truncated (head…tail), with the full id on hover (title attr).
 * A real name is shown verbatim.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isOpaqueId(v: unknown): boolean {
  return typeof v === "string" && (UUID_RE.test(v) || (v.length >= 24 && !v.includes(" ")));
}
function shortId(v: unknown): string {
  const s = String(v ?? "");
  return s.length > 14 ? `${s.slice(0, 8)}…${s.slice(-4)}` : s;
}

/** Raw document as a plain record for TfoRawJsonSection. */
const rawJson = computed<Record<string, unknown>>(
  () => (props.postmortem ?? {}) as unknown as Record<string, unknown>,
);

function closeDetail() {
  layoutStore.toggleDetailPanel(false);
}
</script>

<template>
  <TfoDetailPanel
    class="postmortem-detail"
    :title="t('operations.postmortems.detail.title')"
    :subtitle="postmortem?.incidentTitle || postmortem?.incidentId"
    icon="carbon:document"
  >
    <template
      v-if="postmortem"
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
      v-if="postmortem"
      #default
    >
      <!-- Status banner -->
      <div
        class="status-banner"
        :style="bannerStyle"
      >
        <TfoIcon icon="carbon:document" />
        <span>
          <strong>{{ statusLabel(postmortem.status).toUpperCase() }}</strong>
          — {{ postmortem.title }}
        </span>
        <span class="status-banner__spacer" />
        <span
          v-if="locked"
          class="status-banner__note"
        >{{ t('operations.postmortems.detail.lockedNote') }}</span>
      </div>

      <TfoVerticalTabs
        v-model="activeTab"
        :tabs="formTabs"
        :descriptions="tabDescriptions"
        boxed
      >
        <!-- Summary: title + one-paragraph summary + meta -->
        <template #summary>
          <div class="pm-fields">
            <div class="pm-field">
              <label class="pm-field__label">
                <TfoIcon
                  icon="carbon:text-annotation"
                  :size="16"
                />
                {{ t('operations.postmortems.detail.field.title') }}
              </label>
              <TfoTextInput
                v-if="!locked"
                v-model:value="formTitle"
                :placeholder="t('operations.postmortems.detail.placeholder.title')"
                size="large"
              />
              <div
                v-else
                class="pm-readonly pm-readonly--title"
              >
                {{ formTitle || "—" }}
              </div>
            </div>
            <div class="pm-field">
              <label class="pm-field__label">
                <TfoIcon
                  icon="carbon:document"
                  :size="16"
                />
                {{ t('operations.postmortems.detail.field.summary') }}
              </label>
              <TfoTextInput
                v-if="!locked"
                v-model:value="formSummary"
                type="textarea"
                :rows="6"
                :placeholder="t('operations.postmortems.detail.placeholder.summary')"
              />
              <div
                v-else
                class="pm-readonly pm-readonly--summary"
              >
                {{ formSummary || "—" }}
              </div>
            </div>
            <div class="pm-section">
              <TfoKeyValueColor
                :title="t('operations.postmortems.detail.meta.title')"
                icon="carbon:information"
                :rows="metaRows"
              >
                <template #value-author="{ row }">
                  <span
                    v-if="isOpaqueId(row.value)"
                    class="pm-id"
                    :title="String(row.value)"
                  >{{ shortId(row.value) }}</span>
                  <span v-else>{{ row.value }}</span>
                </template>
                <template #value-reviewer="{ row }">
                  <span
                    v-if="isOpaqueId(row.value)"
                    class="pm-id"
                    :title="String(row.value)"
                  >{{ shortId(row.value) }}</span>
                  <span v-else>{{ row.value }}</span>
                </template>
              </TfoKeyValueColor>
            </div>
          </div>
        </template>

        <!-- Source: linkage back to the originating incident / alert -->
        <template #source>
          <div class="pm-fields">
            <div class="pm-section">
              <TfoKeyValueColor
                :title="t('operations.postmortems.detail.source.title')"
                icon="carbon:link"
                :rows="sourceRows"
                :empty-text="t('operations.postmortems.detail.source.empty')"
              />
            </div>
            <div class="pm-section">
              <TfoSectionLabel
                :label="t('operations.postmortems.detail.source.links')"
                icon="carbon:launch"
              />
              <div class="pm-source-links">
                <TfoButton
                  variant="secondary"
                  size="sm"
                  @click="viewRcaReport"
                >
                  <TfoIcon
                    icon="carbon:incident"
                    :size="14"
                  />
                  {{ t('operations.postmortems.detail.source.viewIncident') }}
                </TfoButton>
              </div>
            </div>
            <TfoRawJsonSection
              :data="rawJson"
              :label="t('operations.postmortems.detail.rawJson')"
              :title="t('operations.postmortems.detail.viewRawJson')"
              icon="code"
              :default-open="false"
              class="tfo-rawjson-section detail-section"
            />
          </div>
        </template>

        <!-- Details: impact / detection / response / lessons learned -->
        <template #details>
          <div class="pm-fields">
            <div class="pm-field">
              <label class="pm-field__label">
                <TfoIcon
                  icon="carbon:impact"
                  :size="16"
                />
                {{ t('operations.postmortems.detail.field.impact') }}
              </label>
              <TfoTextInput
                v-if="!locked"
                v-model:value="formImpact"
                type="textarea"
                :rows="4"
                :placeholder="t('operations.postmortems.detail.placeholder.impact')"
              />
              <div
                v-else
                class="pm-readonly pm-readonly--block"
              >
                {{ formImpact || "—" }}
              </div>
            </div>
            <div class="pm-field">
              <label class="pm-field__label">
                <TfoIcon
                  icon="carbon:search"
                  :size="16"
                />
                {{ t('operations.postmortems.detail.field.detection') }}
              </label>
              <TfoTextInput
                v-if="!locked"
                v-model:value="formDetection"
                type="textarea"
                :rows="4"
                :placeholder="t('operations.postmortems.detail.placeholder.detection')"
              />
              <div
                v-else
                class="pm-readonly pm-readonly--block"
              >
                {{ formDetection || "—" }}
              </div>
            </div>
            <div class="pm-field">
              <label class="pm-field__label">
                <TfoIcon
                  icon="carbon:rescue"
                  :size="16"
                />
                {{ t('operations.postmortems.detail.field.response') }}
              </label>
              <TfoTextInput
                v-if="!locked"
                v-model:value="formResponse"
                type="textarea"
                :rows="4"
                :placeholder="t('operations.postmortems.detail.placeholder.response')"
              />
              <div
                v-else
                class="pm-readonly pm-readonly--block"
              >
                {{ formResponse || "—" }}
              </div>
            </div>
            <div class="pm-field">
              <label class="pm-field__label">
                <TfoIcon
                  icon="carbon:idea"
                  :size="16"
                />
                {{ t('operations.postmortems.detail.field.lessonsLearned') }}
              </label>
              <TfoTextInput
                v-if="!locked"
                v-model:value="formLessons"
                type="textarea"
                :rows="4"
                :placeholder="t('operations.postmortems.detail.placeholder.lessonsLearned')"
              />
              <div
                v-else
                class="pm-readonly pm-readonly--block"
              >
                {{ formLessons || "—" }}
              </div>
            </div>
          </div>
        </template>

        <!-- Action items: description + owner + due date + done -->
        <template #actionItems>
          <div class="pm-actions">
            <div
              v-for="item in formActionItems"
              :key="item.id"
              class="pm-action-row"
            >
              <TfoButton
                :variant="item.status === 'done' ? 'secondary' : 'ghost'"
                size="sm"
                :disabled="locked"
                @click="toggleActionItem(item.id)"
              >
                <TfoIcon
                  :icon="item.status === 'done' ? 'carbon:checkmark' : 'carbon:circle-dash'"
                  :size="14"
                />
              </TfoButton>
              <div class="pm-action-row__body">
                <span
                  class="pm-action-row__desc"
                  :class="{ 'is-done': item.status === 'done' }"
                >{{ item.description }}</span>
                <div
                  v-if="item.assignee || item.dueDate"
                  class="pm-action-row__meta"
                >
                  <span v-if="item.assignee">
                    <TfoIcon
                      icon="carbon:user"
                      :size="12"
                    />
                    {{ item.assignee }}
                  </span>
                  <span v-if="item.dueDate">
                    <TfoIcon
                      icon="carbon:calendar"
                      :size="12"
                    />
                    {{ item.dueDate }}
                  </span>
                </div>
              </div>
              <TfoButton
                variant="ghost"
                size="sm"
                :disabled="locked"
                @click="removeActionItem(item.id)"
              >
                <TfoIcon
                  icon="carbon:trash-can"
                  :size="14"
                />
              </TfoButton>
            </div>
            <p
              v-if="formActionItems.length === 0"
              class="pm-empty"
            >
              {{ t('operations.postmortems.detail.actionItems.empty') }}
            </p>
            <div
              v-if="!locked"
              class="pm-action-add"
            >
              <TfoTextInput
                v-model:value="newItemDescription"
                :placeholder="t('operations.postmortems.detail.actionItems.placeholder')"
                size="large"
                @keyup.enter="addActionItem"
              />
              <TfoTextInput
                v-model:value="newItemOwner"
                :placeholder="t('operations.postmortems.detail.actionItems.ownerPlaceholder')"
                size="large"
              />
              <TfoDatePicker
                v-model:value="newItemDueDate"
                :placeholder="t('operations.postmortems.detail.actionItems.duePlaceholder')"
                size="large"
              />
              <TfoButton
                variant="primary"
                size="sm"
                @click="addActionItem"
              >
                <TfoIcon
                  icon="carbon:add"
                  :size="14"
                />
                {{ t('operations.postmortems.detail.actionItems.add') }}
              </TfoButton>
            </div>
          </div>
        </template>

        <!-- Timeline: incident events + lifecycle -->
        <template #timeline>
          <TfoHistoryTimelineEvents
            :events="timelineEvents"
            :title="t('operations.postmortems.detail.timeline')"
          />
        </template>

        <!-- RCA: sync from the incident + markdown content -->
        <template #rca>
          <div class="pm-fields">
            <TfoSectionLabel
              :label="t('operations.postmortems.detail.rca.title')"
              icon="carbon:ai-status"
            >
              <template #actions>
                <TfoButton
                  variant="secondary"
                  size="sm"
                  :disabled="!postmortem.rcaContent"
                  @click="viewRcaReport"
                >
                  <TfoIcon
                    icon="carbon:ai-status"
                    :size="14"
                  />
                  {{ t('operations.postmortems.detail.rca.viewReport') }}
                </TfoButton>
                <TfoButton
                  variant="primary"
                  size="sm"
                  @click="postmortem && emit('sync-rca', postmortem.id)"
                >
                  <TfoIcon
                    icon="carbon:renew"
                    :size="14"
                  />
                  {{ t('operations.postmortems.detail.rca.sync') }}
                </TfoButton>
              </template>
            </TfoSectionLabel>
            <p
              v-if="!postmortem.rcaContent"
              class="pm-empty"
            >
              {{ t('operations.postmortems.detail.rca.empty') }}
            </p>
            <TfoMarkdownView
              v-else
              :source="postmortem.rcaContent"
              :max-height="520"
            />
          </div>
        </template>
      </TfoVerticalTabs>
    </template>
    <template
      v-if="postmortem"
      #foot
    >
      <div class="tfo-modal-footer">
        <TfoButton
          v-if="postmortem.status === 'draft'"
          variant="ghost"
          size="sm"
          @click="emit('submit', postmortem.id)"
        >
          {{ t('operations.postmortems.actions.submit') }}
        </TfoButton>
        <TfoButton
          v-if="postmortem.status !== 'published'"
          variant="ghost"
          size="sm"
          @click="emit('publish', postmortem.id)"
        >
          {{ t('operations.postmortems.actions.publish') }}
        </TfoButton>
        <TfoButton
          v-if="postmortem.status === 'published'"
          variant="ghost"
          size="sm"
          @click="emit('unpublish', postmortem.id)"
        >
          {{ t('operations.postmortems.actions.unpublish') }}
        </TfoButton>
        <TfoButton
          v-if="!locked"
          variant="primary"
          size="sm"
          @click="handleSave"
        >
          {{ t('operations.postmortems.actions.save') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="closeDetail"
        >
          {{ t('operations.postmortems.actions.close') }}
        </TfoButton>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/operations/postmortems/PostmortemDetailPanel.scss"></style>
