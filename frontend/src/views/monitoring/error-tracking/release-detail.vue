<script setup lang="ts">
/**
 * Error Tracking — Release Detail (Signals → APM → Error Tracking, Phase 2).
 *
 * Thin orchestrator: stat row → Source Maps (artifacts + upload) → issues first
 * seen in this release. State lives in useReleaseDetail.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader, TfoStatCard, TfoButton, TfoIcon } from "@/platform";
import { ReleaseArtifactsSection, ErrorIssuesSection } from "./components";
import { useReleaseDetail } from "./useReleaseDetail";
import type { ErrorIssue } from "@/api/error-tracking";

const { t } = useI18n();
const router = useRouter();

const { version, loading, uploading, release, artifacts, issues, uploadArtifact } =
  useReleaseDetail();

const subtitle = computed(() => {
  const p = release.value?.project;
  return p ? `${p.service} · ${p.environment}` : "";
});

const stats = computed(() => ({
  events: release.value?.events ?? 0,
  users: release.value?.users ?? 0,
  newIssues: release.value?.newIssues ?? 0,
  regressed: release.value?.regressed ?? 0,
}));

function back() {
  router.push("/operations/error-tracking/releases");
}

function viewIssuesInRelease() {
  void router.push({
    path: "/operations/error-tracking",
    query: { release: version.value },
  });
}

function openIssue(issue: ErrorIssue) {
  router.push(`/operations/error-tracking/${encodeURIComponent(issue.id)}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="version || t('monitoring.errorTracking.release.title')"
      :subtitle="subtitle"
      icon="carbon:tag"
    >
      <template #actions>
        <TfoButton
          variant="info"
          size="sm"
          @click="viewIssuesInRelease"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:warning-alt" />
          </template>
          {{ t('monitoring.errorTracking.release.action.viewIssues') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="back"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('monitoring.errorTracking.release.backToReleases') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.errorTracking.col.events')"
        :value="stats.events"
        icon="carbon:data-vis-1"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.errorTracking.col.users')"
        :value="stats.users"
        icon="carbon:user-multiple"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.errorTracking.release.stat.newIssues')"
        :value="stats.newIssues"
        icon="carbon:warning-alt"
        accent="error"
        :value-color="stats.newIssues > 0 ? '#ef4444' : undefined"
      />
      <TfoStatCard
        :label="t('monitoring.errorTracking.release.stat.regressed')"
        :value="stats.regressed"
        icon="carbon:undo"
        accent="warning"
        :value-color="stats.regressed > 0 ? '#f59e0b' : undefined"
      />
    </div>

    <ReleaseArtifactsSection
      :artifacts="artifacts"
      :loading="loading"
      :uploading="uploading"
      @upload="uploadArtifact"
    />

    <ErrorIssuesSection
      :issues="issues"
      :loading="loading"
      @row-click="openIssue"
    />
  </div>
</template>
