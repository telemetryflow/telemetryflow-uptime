<script setup lang="ts">
/**
 * Invoice Detail Drawer — right-side panel built on TfoDetailPanel (same
 * design as the Uptime Monitor detail): #stats KPI cards row, body sections
 * rendered with TfoKeyValueColor, framed TfoRawJsonSection, and a #foot with
 * Close + Preview Invoice actions.
 */

import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { TfoKeyValueColor, TfoButton, TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { Invoice } from "@/types/subscription";
import { INVOICE_STATUS, formatPrice } from "@/types/subscription";
import { formatTimestamp } from "@/utils/format";

const props = defineProps<{
  show: boolean;
  invoice: Invoice | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  preview: [invoice: Invoice];
}>();

const { t } = useI18n();

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open
// state (same wiring as AuditDetail / MonitorDetailPanel).
const layoutStore = useLayoutStore();
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

// ==================== HELPERS ====================

type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

function statusAccent(invoice: Invoice): Accent {
  const color = INVOICE_STATUS[invoice.status]?.color;
  if (color === "success") return "success";
  if (color === "warning") return "warning";
  if (color === "error") return "error";
  return "default";
}

function statusColor(invoice: Invoice): string {
  const color = INVOICE_STATUS[invoice.status]?.color;
  if (color === "success") return "#22c55e";
  if (color === "error") return "#ef4444";
  if (color === "warning") return "#f59e0b";
  return "#64748b";
}

const resultStatusConfig: Record<string, { color: string; bg: string; borderColor: string; icon: string }> = {
  success: { color: "#22c55e", bg: "rgba(34, 197, 94, 0.1)", borderColor: "rgba(34, 197, 94, 0.2)", icon: "carbon:checkmark-filled" },
  error:   { color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)", borderColor: "rgba(239, 68, 68, 0.2)", icon: "carbon:error-filled" },
  warning: { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)", borderColor: "rgba(245, 158, 11, 0.2)", icon: "carbon:time" },
};

function getResultStatus(invoice: Invoice) {
  const key = invoice.isOverdue ? "error" : invoice.status === "PAID" ? "success" : "warning";
  return resultStatusConfig[key];
}

const fmtShort = (ts: number) => formatTimestamp(ts).slice(0, 10);

// ==================== DETAIL STATS (4 KPI cards) ====================

const detailStats = computed(() => {
  if (!props.invoice) return [];
  const invoice = props.invoice;
  return [
    {
      icon: invoice.status === "PAID" ? "carbon:checkmark-filled" : invoice.isOverdue ? "carbon:warning-filled" : "carbon:time",
      accent: statusAccent(invoice),
      valueColor: statusColor(invoice),
      title: t("settings.subscription.table.status"),
      value: INVOICE_STATUS[invoice.status]?.label || invoice.status,
    },
    {
      icon: "carbon:money",
      accent: "primary" as Accent,
      valueColor: "#8b5cf6",
      title: t("settings.subscription.total"),
      value: invoice.formattedTotal,
    },
    {
      icon: "carbon:wallet",
      accent: invoice.amountDue > 0 ? ("error" as Accent) : ("success" as Accent),
      valueColor: invoice.amountDue > 0 ? "#ef4444" : "#22c55e",
      title: t("settings.subscription.amountDue"),
      value: invoice.amountDue > 0 ? invoice.formattedAmountDue : formatPrice(0),
    },
    {
      icon: "carbon:calendar",
      accent: "info" as Accent,
      valueColor: "#3b82f6",
      title: t("settings.subscription.table.dueDate"),
      value: invoice.isOverdue
        ? t("settings.subscription.overdue")
        : t("settings.subscription.daysCount", { n: invoice.daysUntilDue }, invoice.daysUntilDue),
    },
  ];
});

// ==================== KEY/VALUE GRID SECTIONS ====================

const rawData = computed<Record<string, unknown>>(
  () => (props.invoice ?? {}) as unknown as Record<string, unknown>,
);

const invoiceItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.invoice) return [];
  const invoice = props.invoice;
  return [
    { key: t("settings.subscription.invoiceNumberLabel"), value: invoice.invoiceNumber, icon: "carbon:receipt", iconColor: "#6366f1", mono: true },
    { key: t("settings.subscription.table.status"), value: INVOICE_STATUS[invoice.status]?.label || invoice.status, icon: "carbon:flag", iconColor: statusColor(invoice), valueColor: statusColor(invoice) },
    { key: t("settings.subscription.currency"), value: invoice.currency.toUpperCase(), icon: "carbon:currency", iconColor: "#0ea5e9", mono: true },
    { key: t("settings.subscription.created"), value: formatTimestamp(invoice.createdAt), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  ];
});

const periodItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.invoice) return [];
  const invoice = props.invoice;
  return [
    { key: t("settings.subscription.periodStart"), value: fmtShort(invoice.periodStart), icon: "carbon:calendar", iconColor: "#3b82f6", mono: true },
    { key: t("settings.subscription.periodEnd"), value: fmtShort(invoice.periodEnd), icon: "carbon:calendar", iconColor: "#0ea5e9", mono: true },
    { key: t("settings.subscription.table.dueDate"), value: fmtShort(invoice.dueDate), icon: "carbon:calendar-heat-map", iconColor: invoice.isOverdue ? "#ef4444" : "#f59e0b", mono: true },
    ...(invoice.paidAt ? [{ key: t("settings.subscription.paidAt"), value: formatTimestamp(invoice.paidAt), icon: "carbon:checkmark-outline", iconColor: "#22c55e", mono: true }] : []),
  ];
});

const summaryItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.invoice) return [];
  const invoice = props.invoice;
  return [
    { key: t("settings.subscription.subtotal"), value: formatPrice(invoice.subtotal), icon: "carbon:calculator", iconColor: "#6366f1", mono: true },
    ...(invoice.discount > 0 ? [{ key: t("settings.subscription.discount"), value: `-${formatPrice(invoice.discount)}`, icon: "carbon:tag", iconColor: "#22c55e", valueColor: "#22c55e", mono: true }] : []),
    ...(invoice.tax > 0 ? [{ key: `${t("settings.subscription.tax")} (${invoice.taxRate}%)`, value: formatPrice(invoice.tax), icon: "carbon:percentage", iconColor: "#f59e0b", mono: true }] : []),
    { key: t("settings.subscription.amountPaid"), value: formatPrice(invoice.amountPaid), icon: "carbon:money", iconColor: "#22c55e", mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    :title="t('settings.subscription.invoiceDetails')"
    icon="carbon:receipt"
  >
    <template #stats>
      <TfoStatCard
        v-for="(config, index) in detailStats"
        v-if="invoice"
        :key="`invoice-stat-${index}`"
        size="small"
        :label="config.title"
        :value="String(config.value)"
        :icon="config.icon"
        :accent="config.accent"
        :value-color="config.valueColor"
      />
    </template>

    <template #foot>
      <TfoButton
        variant="ghost"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
      <TfoButton
        variant="primary"
        :disabled="!invoice"
        @click="invoice && emit('preview', invoice)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:zoom-in" />
        </template>
        {{ t('settings.subscription.previewInvoice') }}
      </TfoButton>
    </template>

    <template v-if="invoice">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :style="{
          backgroundColor: getResultStatus(invoice).bg,
          color: getResultStatus(invoice).color,
          borderColor: getResultStatus(invoice).borderColor,
        }"
      >
        <TfoIcon :icon="getResultStatus(invoice).icon" />
        <span>
          <strong>{{ INVOICE_STATUS[invoice.status].label.toUpperCase() }}</strong>
          <template v-if="invoice.isOverdue"> {{ t('settings.subscription.overdueSuffix') }}</template>
        </span>
      </div>

      <div class="detail-content">
        <!-- Invoice Information -->
        <TfoKeyValueColor
          :title="t('settings.subscription.invoiceInformation')"
          icon="carbon:document"
          :rows="invoiceItems"
        />

        <!-- Billing Period -->
        <TfoKeyValueColor
          :title="t('settings.subscription.billingPeriod')"
          icon="carbon:calendar"
          :rows="periodItems"
        />

        <!-- Line Items -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="carbon:list"
            :label="t('settings.subscription.lineItems')"
          />
          <table class="info-table line-items-table">
            <thead>
              <tr>
                <th class="info-label">
                  {{ t('settings.subscription.description') }}
                </th>
                <th
                  class="info-label"
                  style="text-align: right; width: 60px"
                >
                  {{ t('settings.subscription.qty') }}
                </th>
                <th
                  class="info-label"
                  style="text-align: right; width: 90px"
                >
                  {{ t('settings.subscription.unitPrice') }}
                </th>
                <th
                  class="info-label"
                  style="text-align: right; width: 90px"
                >
                  {{ t('settings.subscription.table.amount') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in invoice.lineItems"
                :key="item.id"
              >
                <td class="info-value">
                  {{ item.description }}
                </td>
                <td
                  class="info-value"
                  style="text-align: right"
                >
                  {{ item.quantity }}
                </td>
                <td
                  class="info-value"
                  style="text-align: right"
                >
                  {{ formatPrice(item.unitAmount) }}
                </td>
                <td
                  class="info-value"
                  style="text-align: right"
                >
                  <strong>{{ formatPrice(item.amount) }}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Payment Summary -->
        <TfoKeyValueColor
          :title="t('settings.subscription.paymentSummary')"
          icon="carbon:money"
          :rows="summaryItems"
        />

        <!-- Raw JSON — self-contained TFO component -->
        <TfoRawJsonSection
          :data="rawData"
          :label="t('settings.subscription.rawInvoiceJson')"
          :title="t('settings.subscription.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/subscription/components/InvoiceDetailDrawer.scss"></style>
