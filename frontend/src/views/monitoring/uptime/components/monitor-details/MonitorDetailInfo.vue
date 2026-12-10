<script setup lang="ts">
// Monitor Detail — status banner + Basic Information + Check Configuration + SSL.
// Presentational: all values arrive via props from useMonitorDetail.
// Plain key/value fields render through TfoKeyValueTable (.tfo-kv-table look);
// meaningful colored values (Status, HTTP Method, SSL expiry/protocol) stay as
// TfoBadge/NTag badges in the section header.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoBadge, TfoKeyValueColor } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import type { Monitor } from "@/types/uptime";
import type { MonitorStatusStyle } from "./useMonitorDetail";

const { t } = useI18n();

type BadgeVariant = "default" | "success" | "warning" | "error" | "info" | "new";

function statusBadgeVariant(status: string): BadgeVariant {
  switch (status.toLowerCase()) {
    case "up":
    case "running":
      return "success";
    case "degraded":
      return "warning";
    case "down":
    case "error":
      return "error";
    default:
      return "default";
  }
}

function methodBadgeVariant(method: string): BadgeVariant {
  switch (method.toUpperCase()) {
    case "GET":
      return "info";
    case "POST":
      return "success";
    case "PUT":
      return "warning";
    case "DELETE":
      return "error";
    case "PATCH":
      return "new";
    default:
      return "default";
  }
}

interface UrlInfo {
  protocol: string;
  hostname: string;
  port: string;
  pathname: string;
  fullUrl: string;
}

interface TypeInfo {
  label: string;
  icon: string;
  color: string;
}

interface SslCertInfo {
  label: string;
  tagType: "success" | "warning" | "error" | "default";
  icon: string;
  expiryColor: string;
  daysUntilExpiry?: number;
  warningDays: number;
  validFrom?: number;
  validTo?: number;
  issuer?: string;
  subject?: string;
  protocol?: string;
  cipher?: string;
}

const props = defineProps<{
  monitor: Monitor;
  monitorStatus: MonitorStatusStyle;
  typeInfo: TypeInfo;
  urlInfo: UrlInfo | null;
  sslCertInfo: SslCertInfo | null;
  formatTimestamp: (ts: number) => string;
}>();

const basicRows = computed<ColorKeyValueRow[]>(() => {
  const rows: ColorKeyValueRow[] = [
    {
      key: t("monitoring.uptime.detail.info.monitorId"),
      value: props.monitor.id,
      icon: "carbon:fingerprint",
      iconColor: "#6366f1",
      mono: true,
    },
    {
      key: t("monitoring.uptime.detail.info.name"),
      value: props.monitor.name,
      icon: "carbon:tag",
      iconColor: "#3b82f6",
    },
    {
      key: t("monitoring.uptime.detail.info.status"),
      value: props.monitor.status,
      icon: "carbon:dot-mark",
      iconColor: "#22c55e",
      slot: "status",
    },
  ];
  if (props.monitor.httpMethod) {
    rows.push({
      key: t("monitoring.uptime.detail.info.httpMethod"),
      value: props.monitor.httpMethod,
      icon: "carbon:api",
      iconColor: "#f59e0b",
      slot: "method",
    });
  }
  rows.push(
    {
      key: t("monitoring.uptime.detail.info.url"),
      value: props.urlInfo?.fullUrl ?? "—",
      icon: "carbon:link",
      iconColor: "#06b6d4",
      mono: true,
    },
    {
      key: t("monitoring.uptime.detail.info.hostname"),
      value: props.urlInfo?.hostname ?? "—",
      icon: "carbon:network-3",
      iconColor: "#8b5cf6",
      mono: true,
    },
    {
      key: t("monitoring.uptime.detail.info.monitorType"),
      value: props.typeInfo.label,
      icon: "carbon:categories",
      iconColor: "#ec4899",
    },
    {
      key: t("monitoring.uptime.detail.info.lastCheck"),
      value: props.monitor.lastCheckAt
        ? props.formatTimestamp(props.monitor.lastCheckAt)
        : t("monitoring.uptime.detail.info.never"),
      icon: "carbon:time",
      iconColor: "#0ea5e9",
      mono: true,
    },
  );
  return rows;
});

const configRows = computed<ColorKeyValueRow[]>(() => [
  {
    key: t("monitoring.uptime.detail.info.interval"),
    value: t("monitoring.uptime.detail.info.seconds", { n: props.monitor.interval }),
    icon: "carbon:timer",
    iconColor: "#3b82f6",
  },
  {
    key: t("monitoring.uptime.detail.info.timeout"),
    value: t("monitoring.uptime.detail.info.seconds", { n: props.monitor.timeout }),
    icon: "carbon:hourglass",
    iconColor: "#f59e0b",
  },
  {
    key: t("monitoring.uptime.detail.info.retries"),
    value: props.monitor.retries,
    icon: "carbon:restart",
    iconColor: "#8b5cf6",
  },
  {
    key: t("monitoring.uptime.detail.info.active"),
    value: props.monitor.isActive
      ? t("monitoring.uptime.detail.info.yes")
      : t("monitoring.uptime.detail.info.no"),
    icon: "carbon:power",
    iconColor: props.monitor.isActive ? "#22c55e" : "#ef4444",
    valueColor: props.monitor.isActive ? "#22c55e" : "#ef4444",
  },
]);

const sslRows = computed<ColorKeyValueRow[]>(() => {
  const ssl = props.sslCertInfo;
  if (!ssl) return [];
  const rows: ColorKeyValueRow[] = [
    {
      key: t("monitoring.uptime.detail.info.sslCertificate"),
      value: ssl.label,
      icon: "carbon:certificate",
      iconColor: "#6366f1",
      slot: "sslStatus",
    },
  ];
  if (ssl.daysUntilExpiry !== undefined) {
    rows.push({
      key: t("monitoring.uptime.detail.info.expiresIn"),
      value: t("monitoring.uptime.detail.info.days", { n: ssl.daysUntilExpiry }),
      icon: "carbon:calendar",
      iconColor: ssl.expiryColor,
      valueColor: ssl.expiryColor,
    });
  }
  if (ssl.validTo)
    rows.push({ key: t("monitoring.uptime.detail.info.validUntil"), value: props.formatTimestamp(ssl.validTo), icon: "carbon:calendar-heat-map", iconColor: "#0ea5e9", mono: true });
  if (ssl.validFrom)
    rows.push({ key: t("monitoring.uptime.detail.info.validFrom"), value: props.formatTimestamp(ssl.validFrom), icon: "carbon:calendar", iconColor: "#06b6d4", mono: true });
  if (ssl.issuer) rows.push({ key: t("monitoring.uptime.detail.info.issuer"), value: ssl.issuer, icon: "carbon:enterprise", iconColor: "#8b5cf6" });
  if (ssl.subject) rows.push({ key: t("monitoring.uptime.detail.info.subject"), value: ssl.subject, icon: "carbon:user-certification", iconColor: "#ec4899" });
  if (ssl.protocol) rows.push({ key: t("monitoring.uptime.detail.info.protocol"), value: ssl.protocol, icon: "carbon:security", iconColor: "#22c55e", mono: true });
  if (ssl.cipher) rows.push({ key: t("monitoring.uptime.detail.info.cipher"), value: ssl.cipher, icon: "carbon:locked", iconColor: "#f59e0b", mono: true });
  return rows;
});
</script>

<template>
  <!-- Status Banner -->
  <div
    class="status-banner"
    :style="{
      backgroundColor: monitorStatus.bg,
      color: monitorStatus.color,
      borderColor: monitorStatus.borderColor,
    }"
  >
    <TfoIcon
      :icon="monitor.status === 'up' ? 'carbon:checkmark-filled' :
        monitor.status === 'degraded' ? 'carbon:warning-filled' :
        monitor.status === 'paused' ? 'carbon:pause-filled' :
        monitor.status === 'pending' ? 'carbon:time' :
        'carbon:error-filled'
      "
    />
    <span><strong>{{ monitor.status.toUpperCase() }}</strong> - {{ monitor.name }}</span>
  </div>

  <!-- Basic Information -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('monitoring.uptime.detail.info.basicInfo')"
      icon="carbon:information"
      :rows="basicRows"
    >
      <template #value-status>
        <TfoBadge :variant="statusBadgeVariant(monitor.status)">
          {{ monitor.status.toUpperCase() }}
        </TfoBadge>
      </template>
      <template #value-method>
        <TfoBadge
          v-if="monitor.httpMethod"
          :variant="methodBadgeVariant(monitor.httpMethod)"
        >
          {{ monitor.httpMethod.toUpperCase() }}
        </TfoBadge>
      </template>
    </TfoKeyValueColor>
  </div>

  <!-- Check Configuration -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('monitoring.uptime.detail.info.checkConfig')"
      icon="carbon:settings"
      :rows="configRows"
    />
  </div>

  <!-- SSL Certificate -->
  <div
    v-if="monitor.type === 'https' || monitor.type === 'ssl_certificate'"
    class="detail-section"
  >
    <TfoKeyValueColor
      :title="t('monitoring.uptime.detail.info.sslCertificate')"
      icon="carbon:security"
      :rows="sslRows"
      :empty-text="t('monitoring.uptime.detail.info.awaitingSsl')"
    >
      <template #value-sslStatus>
        <NTag
          v-if="sslCertInfo"
          :type="sslCertInfo.tagType"
          size="tiny"
          round
          :bordered="false"
        >
          <template #icon>
            <TfoIcon :icon="sslCertInfo.icon" />
          </template>
          {{ sslCertInfo.label }}
        </NTag>
      </template>
    </TfoKeyValueColor>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
