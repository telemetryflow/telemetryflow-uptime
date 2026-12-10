<script setup lang="ts">
/* TfoAlertDetail — renders the comprehensive alert metadata sections for the
 * alert detail drawer: snapshot image (fetched via the authenticated endpoint
 * and inlined as a data URI), caption, comprehensive tags grouped by category,
 * impacted resources, response policy, and the triggering query.
 *
 * Owns its markup + external SCSS so views stay thin and rule-compliant
 * (no <style> in views, no hand-rolled <div>+class clusters). Emits `regenerate`
 * so the parent can refresh its alert list after a snapshot regen.
 */
import { ref, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSectionLabel from "@/platform/components/detail/TfoSectionLabel.vue";
import { alertingApi } from "@/api/alerting";
import type { Alert, AlertPriority, AlertTagCategory } from "@/types";

const props = defineProps<{ alert: Alert }>();
const emit = defineEmits<{ regenerate: [id: string] }>();

const { t } = useI18n();

const TAG_CATEGORY_COLOR: Record<string, string> = {
  provider: "#8b5cf6",
  environment: "#3b82f6",
  service: "#10b981",
  severity: "#ef4444",
  priority: "#f59e0b",
  custom: "#64748b",
};

const PRIORITY_LABEL: Record<AlertPriority, string> = {
  P1: "P1",
  P2: "P2",
  P3: "P3",
  P4: "P4",
  P5: "P5",
};

const CATEGORY_ORDER: AlertTagCategory[] = [
  "provider",
  "environment",
  "service",
  "severity",
  "priority",
  "custom",
];

const snapshotDataUri = ref<string | null>(null);
const snapshotLoading = ref(false);
const snapshotError = ref<string | null>(null);
const regenerating = ref(false);
// Local snapshot metadata (initialized from the prop, updated on regenerate)
// so we never mutate the parent's alert object directly.
const snapshotUrl = ref<string | undefined>(props.alert.snapshotUrl);
const snapshotStatus = ref(props.alert.snapshotStatus);
const snapshotGeneratedAt = ref<number | undefined>(props.alert.snapshotGeneratedAt);

const priority = computed<AlertPriority | null>(() => {
  const p = props.alert.priority;
  return p && p in PRIORITY_LABEL ? p : null;
});

const groupedTags = computed(() => {
  if (!props.alert.tags?.length) return [];
  const byCategory = new Map<string, Array<{ key: string; value: string }>>();
  for (const tag of props.alert.tags) {
    const category = tag.category || "custom";
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category)!.push({ key: tag.key, value: tag.value });
  }
  return CATEGORY_ORDER.filter((c) => byCategory.has(c)).map((category) => ({
    category,
    tags: byCategory.get(category)!,
  }));
});

async function loadSnapshot() {
  snapshotDataUri.value = null;
  snapshotError.value = null;
  if (!snapshotUrl.value) return;
  snapshotLoading.value = true;
  try {
    const dataUri = await alertingApi.fetchSnapshotDataUri(props.alert.id);
    snapshotDataUri.value = dataUri;
    if (!dataUri) {
      snapshotError.value = t("alerts.list.detail.snapshotLoadFailed");
    }
  } catch {
    snapshotError.value = t("alerts.list.detail.snapshotLoadFailed");
  } finally {
    snapshotLoading.value = false;
  }
}

async function regenerate() {
  regenerating.value = true;
  snapshotError.value = null;
  try {
    const result = await alertingApi.regenerateSnapshot(props.alert.id);
    if (result?.snapshotUrl) {
      // Update local state only — do not mutate the parent's alert prop.
      snapshotUrl.value = result.snapshotUrl;
      snapshotStatus.value = (result.snapshotStatus as Alert["snapshotStatus"]) || "present";
      snapshotGeneratedAt.value = result.snapshotGeneratedAt;
      await loadSnapshot();
      emit("regenerate", props.alert.id);
    } else {
      snapshotError.value = t("alerts.list.detail.snapshotRegenerateFailed");
    }
  } catch {
    snapshotError.value = t("alerts.list.detail.snapshotRegenerateFailed");
  } finally {
    regenerating.value = false;
  }
}

watch(
  () => props.alert?.id,
  () => {
    // Re-seed local snapshot metadata from the freshly-selected alert.
    snapshotUrl.value = props.alert.snapshotUrl;
    snapshotStatus.value = props.alert.snapshotStatus;
    snapshotGeneratedAt.value = props.alert.snapshotGeneratedAt;
    loadSnapshot();
  },
  { immediate: true },
);
</script>

<template>
  <div class="tfo-alert-detail">
    <!-- Snapshot image -->
    <section
      v-if="snapshotUrl"
      class="tfo-alert-detail__section"
    >
      <TfoSectionLabel
        :label="t('alerts.list.detail.snapshot')"
        icon="carbon:image"
      >
        <template #actions>
          <TfoButton
            variant="ghost"
            size="sm"
            icon="carbon:renew"
            :loading="regenerating"
            @click="regenerate"
          >
            {{ t('alerts.list.detail.snapshotRegenerate') }}
          </TfoButton>
        </template>
      </TfoSectionLabel>
      <div
        v-if="snapshotLoading"
        class="tfo-alert-detail__snapshot-placeholder"
      >
        <TfoIcon
          icon="carbon:circle-dash"
          :size="16"
        />
        <span>{{ t('alerts.list.detail.snapshotLoading') }}</span>
      </div>
      <img
        v-else-if="snapshotDataUri"
        :src="snapshotDataUri"
        :alt="t('alerts.list.detail.snapshotAlt', { name: alert.ruleName })"
        class="tfo-alert-detail__snapshot-img"
        loading="lazy"
      />
      <p
        v-if="snapshotError"
        class="tfo-alert-detail__snapshot-error"
      >
        {{ snapshotError }}
      </p>
      <p
        v-if="snapshotGeneratedAt"
        class="tfo-alert-detail__snapshot-meta"
      >
        {{ t('alerts.list.detail.snapshotGenerated') }}
        <span
          v-if="snapshotStatus === 'cleaned'"
          class="tfo-alert-detail__snapshot-status"
        >({{ t('alerts.list.detail.snapshotCleaned') }})</span>
      </p>
    </section>

    <!-- Priority + Caption — Card Stat Panel (small) row, 2 col × 1 row -->
    <div
      v-if="priority || alert.caption"
      class="grid grid--2"
    >
      <TfoStatCard
        size="small"
        icon="carbon:priority-high"
        accent="warning"
        value-color="#f59e0b"
        :label="t('alerts.list.detail.priority')"
        :value="priority ? PRIORITY_LABEL[priority] : '—'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:quotes"
        accent="info"
        :label="t('alerts.list.detail.caption')"
        :value="alert.caption || '—'"
      />
    </div>

    <!-- Comprehensive tags -->
    <section
      v-if="groupedTags.length"
      class="tfo-alert-detail__section"
    >
      <TfoSectionLabel
        :label="t('alerts.list.detail.tags')"
        icon="carbon:tag-group"
      />
      <div class="tfo-alert-detail__tags">
        <div
          v-for="group in groupedTags"
          :key="group.category"
          class="tfo-alert-detail__tag-group"
        >
          <span
            class="tfo-alert-detail__tag-category"
            :style="{ color: TAG_CATEGORY_COLOR[group.category] || TAG_CATEGORY_COLOR.custom }"
          >{{ t(`alerts.list.detail.tagCategory.${group.category}`) }}</span>
          <span
            v-for="tag in group.tags"
            :key="`${group.category}-${tag.key}`"
            class="tfo-alert-detail__tag-chip"
            :style="{ borderColor: TAG_CATEGORY_COLOR[group.category] || TAG_CATEGORY_COLOR.custom }"
          >
            <span class="tfo-alert-detail__tag-key">{{ tag.key }}</span>
            <span class="tfo-alert-detail__tag-value">{{ tag.value }}</span>
          </span>
        </div>
      </div>
    </section>

    <!-- Impacted resources -->
    <section
      v-if="alert.impactedResources?.length"
      class="tfo-alert-detail__section"
    >
      <TfoSectionLabel
        :label="t('alerts.list.detail.impactedResources')"
        icon="carbon:bare-metal-server"
        :count="alert.impactedResources.length"
      />
      <ul class="tfo-alert-detail__resources">
        <li
          v-for="r in alert.impactedResources"
          :key="r"
          class="tfo-alert-detail__resource"
        >
          <TfoIcon
            class="tfo-alert-detail__resource-icon"
            icon="carbon:bare-metal-server"
            :size="14"
          />
          <span>{{ r }}</span>
        </li>
      </ul>
    </section>

    <!-- Policy -->
    <section
      v-if="alert.policy"
      class="tfo-alert-detail__section"
    >
      <TfoSectionLabel
        :label="t('alerts.list.detail.policy')"
        icon="carbon:document"
      />
      <div class="tfo-alert-detail__policy">
        <div class="tfo-alert-detail__policy-name">
          <TfoIcon
            icon="carbon:document"
            :size="14"
          />
          <span>{{ alert.policy.name }}</span>
        </div>
        <p
          v-if="alert.policy.description"
          class="tfo-alert-detail__policy-desc"
        >
          {{ alert.policy.description }}
        </p>
        <a
          v-if="alert.policy.runbookUrl"
          :href="alert.policy.runbookUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="tfo-alert-detail__policy-runbook"
        >
          <TfoIcon
            icon="carbon:book"
            :size="14"
          />
          {{ t('alerts.list.detail.runbook') }}
        </a>
      </div>
    </section>

    <!-- Query -->
    <section
      v-if="alert.query"
      class="tfo-alert-detail__section"
    >
      <TfoSectionLabel
        :label="`${t('alerts.list.detail.query')} (${alert.queryLanguage || 'query'})`"
        icon="carbon:code"
      />
      <pre class="tfo-alert-detail__query"><code>{{ alert.query }}</code></pre>
    </section>
  </div>
</template>

<style scoped lang="scss" src="@/platform/styles/components/_tfo-alert-detail.scss"></style>
