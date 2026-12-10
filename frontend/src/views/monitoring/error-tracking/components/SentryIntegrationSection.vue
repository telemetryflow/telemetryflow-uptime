<script setup lang="ts">
/**
 * SentryIntegrationSection — the Sentry integration surface on the Releases page
 * (spec §14.2). Shows connection status, the Sentry org/base URL, the webhook
 * URL to paste into Sentry (copyable), the signing-secret state (never the secret
 * itself), and the Sentry→TFO project mapping. Enable/disable toggles live.
 * Grouped in one TfoSectionCard. Full edit form (secret, mapping) is a follow-up.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import {
  TfoSectionCard,
  TfoKeyValueColor,
  TfoDataTable,
  TfoBadge,
  TfoButton,
  TfoIcon,
  TfoEmptyState,
  TfoTableHeaderCell,
  type ColorKeyValueRow,
} from "@/platform";
import type { SentryIntegration, SentryProjectMapping } from "@/api/error-tracking";

const props = defineProps<{
  integration: SentryIntegration | null;
  loading: boolean;
}>();

const emit = defineEmits<{ "toggle-enabled": [next: boolean] }>();

const { t } = useI18n();

const rows = computed<ColorKeyValueRow[]>(() => {
  const i = props.integration;
  if (!i) return [];
  return [
    { key: t("monitoring.errorTracking.sentry.status"), icon: "carbon:plug", iconColor: "#6366f1", slot: "status" },
    { key: t("monitoring.errorTracking.sentry.org"), value: i.sentryOrgSlug || "—", icon: "carbon:enterprise", iconColor: "#0ea5e9" },
    { key: t("monitoring.errorTracking.sentry.baseUrl"), value: i.sentryBaseUrl || "—", icon: "carbon:link", iconColor: "#14b8a6", mono: true },
    { key: t("monitoring.errorTracking.sentry.webhookUrl"), icon: "carbon:api", iconColor: "#f59e0b", mono: true, slot: "webhook" },
    { key: t("monitoring.errorTracking.sentry.secret"), icon: "carbon:password", iconColor: "#8b5cf6", slot: "secret" },
  ];
});

const mapColumns = computed<DataTableColumns<SentryProjectMapping>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.sentry.map.sentryProject"), caption: t("monitoring.errorTracking.sentry.map.sentryProjectSub") }),
    key: "sentryProject",
    minWidth: 220,
    render: (row) => h("span", { style: { fontFamily: "Inter, monospace" } }, row.sentryProject),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.sentry.map.tfoProject"), caption: t("monitoring.errorTracking.sentry.map.tfoProjectSub") }),
    key: "tfoProjectId",
    minWidth: 220,
    render: (row) => h("span", { style: { fontFamily: "Inter, monospace" } }, row.tfoProjectId),
  },
]);

const mapRowKey = (row: SentryProjectMapping) => row.sentryProject;

async function copyWebhook() {
  const url = props.integration?.webhookUrl;
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // clipboard unavailable (insecure context / denied) — no-op, non-fatal
  }
}

function toggle() {
  if (props.integration) emit("toggle-enabled", !props.integration.enabled);
}
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.sentry.title')"
    icon="carbon:plug"
  >
    <template #actions>
      <TfoButton
        v-if="integration"
        :variant="integration.enabled ? 'warning' : 'success'"
        size="sm"
        :loading="loading"
        @click="toggle"
      >
        <template #icon-left>
          <TfoIcon :icon="integration.enabled ? 'carbon:pause' : 'carbon:play'" />
        </template>
        {{ integration.enabled ? t('monitoring.errorTracking.sentry.disable') : t('monitoring.errorTracking.sentry.enable') }}
      </TfoButton>
    </template>

    <template v-if="integration">
      <TfoKeyValueColor
        :rows="rows"
        :title="t('monitoring.errorTracking.sentry.config')"
        icon="carbon:settings"
      >
        <template #value-status>
          <TfoBadge :variant="integration.enabled ? 'success' : 'default'">
            {{ integration.enabled ? t('monitoring.errorTracking.sentry.connected') : t('monitoring.errorTracking.sentry.disconnected') }}
          </TfoBadge>
        </template>
        <template #value-webhook>
          <span class="et-webhook">
            <span class="et-webhook__url">{{ integration.webhookUrl || '—' }}</span>
            <TfoButton
              variant="ghost"
              size="sm"
              :disabled="!integration.webhookUrl"
              @click="copyWebhook"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:copy" />
              </template>
              {{ t('monitoring.errorTracking.sentry.copy') }}
            </TfoButton>
          </span>
        </template>
        <template #value-secret>
          <TfoBadge :variant="integration.hasSecret ? 'success' : 'warning'">
            {{ integration.hasSecret ? t('monitoring.errorTracking.sentry.secretSet') : t('monitoring.errorTracking.sentry.secretMissing') }}
          </TfoBadge>
        </template>
      </TfoKeyValueColor>

      <TfoDataTable
        :title="t('monitoring.errorTracking.sentry.map.title')"
        :subtitle="t('monitoring.errorTracking.sentry.map.subtitle')"
        icon="carbon:arrows-horizontal"
        :columns="mapColumns"
        :data="integration.projectMap"
        :row-key="mapRowKey"
        :scroll-x="460"
        size="small"
      />
    </template>

    <TfoEmptyState
      v-else-if="!loading"
      icon="carbon:plug"
      :title="t('monitoring.errorTracking.sentry.empty.title')"
      :description="t('monitoring.errorTracking.sentry.empty.description')"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/error-tracking/releases.scss"></style>
