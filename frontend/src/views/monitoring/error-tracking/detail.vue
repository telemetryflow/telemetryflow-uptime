<script setup lang="ts">
/**
 * Error Tracking — Issue Detail (Signals → APM → Error Tracking, Phase 1).
 *
 * Header + stat strip + tabbed detail. Overview shows the latest event's
 * stacktrace, the Related panel (trace/logs/pod/host/release), and tag
 * distribution; Events lists the issue's events; Activity shows the history.
 * Releases + AI Insight are flagged as later-phase. All data is real; missing
 * pieces render honest empty states.
 */
import { computed, h, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import type { DataTableColumns } from "naive-ui";
import {
  TfoPageHeader,
  TfoStatCard,
  TfoSectionCard,
  TfoSegmentedControl,
  TfoDataTable,
  TfoBadge,
  TfoButton,
  TfoEmptyState,
  TfoIcon,
  timeCell,
  createActionColumn,
  type TfoSegmentOption,
} from "@/platform";
import { getExportFilename } from "@/utils/export";
import { safeHref } from "@/utils/url-safety";
import {
  errorTrackingApi,
  type ErrorIssue,
  type ErrorEvent,
  type IssueActivity,
  type ErrorRelease,
} from "@/api/error-tracking";
import { ErrorStacktraceSection, ErrorRelatedSection, ReleasesSection, AiInsightSection } from "./components";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const issueId = computed(() => String(route.params.id ?? ""));

const loading = ref(false);
const issue = ref<ErrorIssue | null>(null);
const events = ref<ErrorEvent[]>([]);
const activity = ref<IssueActivity[]>([]);
const releases = ref<ErrorRelease[]>([]);

/** The Sentry (or other) external link for this issue, if any. */
const sentryLink = computed(
  () => issue.value?.externalLinks.find((l) => l.source === "sentry") ?? null,
);

type DetailTab = "overview" | "events" | "releases" | "activity" | "ai";
const activeTab = ref<DetailTab>("overview");

const tabOptions = computed<TfoSegmentOption[]>(() => [
  { value: "overview", label: t("monitoring.errorTracking.detail.tab.overview"), icon: "carbon:information" },
  { value: "events", label: t("monitoring.errorTracking.detail.tab.events"), icon: "carbon:list" },
  { value: "releases", label: t("monitoring.errorTracking.detail.tab.releases"), icon: "carbon:tag" },
  { value: "activity", label: t("monitoring.errorTracking.detail.tab.activity"), icon: "carbon:time" },
  { value: "ai", label: t("monitoring.errorTracking.detail.tab.ai"), icon: "carbon:ai-status" },
]);

const latestEvent = computed<ErrorEvent | null>(() => events.value[0] ?? null);

const tagEntries = computed(() =>
  Object.entries(latestEvent.value?.tags ?? {}).slice(0, 24),
);

async function load() {
  if (!issueId.value) return;
  loading.value = true;
  try {
    const [iss, evs, act] = await Promise.all([
      errorTrackingApi.getIssue(issueId.value),
      errorTrackingApi.getIssueEvents(issueId.value),
      errorTrackingApi.getIssueActivity(issueId.value),
    ]);
    issue.value = iss;
    events.value = evs;
    activity.value = act;
    // Releases scoped to this issue's service (Phase 2).
    const service = iss?.project.service ?? null;
    const rel = await errorTrackingApi.listReleases(service ? { project: service } : {});
    releases.value = rel.data;
  } catch (err: any) {
    console.error("[ErrorTracking] detail load error:", err?.response?.data ?? err?.message ?? err);
    issue.value = null;
    events.value = [];
    activity.value = [];
    releases.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(issueId, load);

function back() {
  router.push("/operations/error-tracking");
}

function openRelease(release: ErrorRelease) {
  void router.push(
    `/operations/error-tracking/releases/${encodeURIComponent(release.version)}`,
  );
}

// ── Events table ─────────────────────────────────────────────────────────────
function openTrace(traceId: string | null) {
  if (!traceId) return;
  router.push(`/signals/apm/traces/waterfall/${encodeURIComponent(traceId)}`);
}

const eventColumns = computed<DataTableColumns<ErrorEvent>>(() => [
  {
    title: t("monitoring.errorTracking.detail.eventCol.time"),
    key: "timestamp",
    width: 180,
    render: (row) => timeCell(row.timestamp),
  },
  {
    title: t("monitoring.errorTracking.detail.eventCol.transaction"),
    key: "transaction",
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row) => row.transaction || "—",
  },
  {
    title: t("monitoring.errorTracking.detail.eventCol.release"),
    key: "release",
    width: 120,
    render: (row) => row.release || "—",
  },
  {
    title: t("monitoring.errorTracking.detail.eventCol.host"),
    key: "host",
    width: 160,
    ellipsis: { tooltip: true },
    render: (row) => row.host || "—",
  },
  {
    title: t("monitoring.errorTracking.detail.eventCol.trace"),
    key: "traceId",
    width: 180,
    render(row) {
      const tid = row.traceId;
      if (!tid) return h("span", { style: { color: "#475569" } }, "—");
      return h(
        TfoButton,
        { variant: "ghost", size: "sm", onClick: () => openTrace(tid) },
        { default: () => `${tid.slice(0, 16)}…` },
      );
    },
  },
  createActionColumn<ErrorEvent>(
    [{ key: "trace", icon: "magnify", label: t("monitoring.errorTracking.related.trace") }],
    (_key, row) => openTrace(row.traceId),
  ),
]);
const eventRowKey = (row: ErrorEvent) => row.eventId;
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="issue?.title || t('monitoring.errorTracking.detail.loading')"
      :subtitle="issue?.culprit || ''"
      icon="carbon:warning-alt"
    >
      <template #actions>
        <a
          v-if="sentryLink && safeHref(sentryLink.url)"
          :href="safeHref(sentryLink.url)"
          target="_blank"
          rel="noopener noreferrer"
          class="et-sentry-link"
        >
          <TfoButton
            variant="info"
            size="sm"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:launch" />
            </template>
            {{ t('monitoring.errorTracking.openInSentry') }}
          </TfoButton>
        </a>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="back"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('monitoring.errorTracking.detail.backToIssues') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- Identity chips -->
    <div
      v-if="issue"
      class="grid grid--stats"
    >
      <TfoStatCard
        :label="t('monitoring.errorTracking.detail.shortId')"
        :value="issue.shortId"
        icon="carbon:hashtag"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.errorTracking.col.events')"
        :value="issue.events"
        icon="carbon:data-vis-1"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.errorTracking.col.users')"
        :value="issue.users"
        icon="carbon:user-multiple"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.errorTracking.detail.state')"
        :value="t(`monitoring.errorTracking.state.${issue.state}`)"
        icon="carbon:flag"
        accent="error"
      />
    </div>

    <TfoSectionCard
      :title="t('monitoring.errorTracking.detail.tabsTitle')"
      icon="carbon:dashboard"
    >
      <TfoSegmentedControl
        v-model="activeTab"
        :options="tabOptions"
      />
    </TfoSectionCard>

    <!-- Overview -->
    <template v-if="activeTab === 'overview'">
      <ErrorStacktraceSection
        :event="latestEvent"
        :loading="loading"
      />
      <ErrorRelatedSection :event="latestEvent" />
      <TfoSectionCard
        :title="t('monitoring.errorTracking.detail.tags')"
        icon="carbon:tag-group"
      >
        <div
          v-if="tagEntries.length"
          class="et-tags"
        >
          <TfoBadge
            v-for="[k, v] in tagEntries"
            :key="k"
            variant="default"
          >
            {{ k }}: {{ v }}
          </TfoBadge>
        </div>
        <TfoEmptyState
          v-else
          icon="carbon:tag-group"
          :title="t('monitoring.errorTracking.detail.noTags.title')"
          :description="t('monitoring.errorTracking.detail.noTags.description')"
        />
      </TfoSectionCard>
    </template>

    <!-- Events -->
    <TfoSectionCard
      v-else-if="activeTab === 'events'"
      :title="t('monitoring.errorTracking.detail.tab.events')"
      icon="carbon:list"
    >
      <TfoDataTable
        v-if="events.length"
        :title="t('monitoring.errorTracking.detail.eventsTable')"
        icon="carbon:list"
        show-count
        :count-label="t('monitoring.errorTracking.detail.eventsCount')"
        searchable
        exportable
        :export-filename="getExportFilename('error-issue-events')"
        :columns="eventColumns"
        :data="events"
        :loading="loading"
        :row-key="eventRowKey"
        :scroll-x="980"
        size="small"
      />
      <TfoEmptyState
        v-else
        icon="carbon:list"
        :title="t('monitoring.errorTracking.detail.noEvents.title')"
        :description="t('monitoring.errorTracking.detail.noEvents.description')"
      />
    </TfoSectionCard>

    <!-- Activity -->
    <TfoSectionCard
      v-else-if="activeTab === 'activity'"
      :title="t('monitoring.errorTracking.detail.tab.activity')"
      icon="carbon:time"
    >
      <ul
        v-if="activity.length"
        class="et-activity"
      >
        <li
          v-for="a in activity"
          :key="a.id"
          class="et-activity__row"
        >
          <TfoBadge variant="info">
            {{ a.type }}
          </TfoBadge>
          <span class="et-activity__time">{{ a.createdAt }}</span>
        </li>
      </ul>
      <TfoEmptyState
        v-else
        icon="carbon:time"
        :title="t('monitoring.errorTracking.detail.noActivity.title')"
        :description="t('monitoring.errorTracking.detail.noActivity.description')"
      />
    </TfoSectionCard>

    <!-- Releases (Phase 2) -->
    <ReleasesSection
      v-else-if="activeTab === 'releases'"
      :releases="releases"
      :loading="loading"
      :title="t('monitoring.errorTracking.detail.tab.releases')"
      @open-release="openRelease"
    />

    <!-- AI Insight (Phase 4) -->
    <AiInsightSection
      v-else
      :issue-id="issueId"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/error-tracking/detail.scss"></style>
