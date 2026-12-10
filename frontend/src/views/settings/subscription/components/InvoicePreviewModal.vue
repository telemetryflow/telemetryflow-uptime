<script setup lang="ts">
/**
 * Invoice Preview Modal
 * Shows a formatted invoice preview that can be zoomed/viewed
 */

import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import {
  NButton,
  NTag,
  NModal,
} from "naive-ui";
import type { Invoice } from "@/types/subscription";
import { INVOICE_STATUS, formatPrice } from "@/types/subscription";
import { formatTimestamp } from "@/utils/format";
import faviconLight from "@/assets/favicon.svg";
import faviconDark from "@/assets/favicon-dark.svg";
import { whiteLabelConfig } from "@/config/whitelabel";

defineProps<{
  show: boolean;
  invoice: Invoice | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ maxWidth: '700px', width: '95vw' }"
    :segmented="{ footer: 'soft' }"
    @update:show="(val) => emit('update:show', val)"
  >
    <template #header>
      <div class="modal-header">
        <TfoIcon
          icon="carbon:receipt"
          class="modal-header-icon"
        />
        <div class="modal-header-text">
          <span class="modal-header-title">{{ t('settings.subscription.invoice.preview') }}</span>
          <span
            v-if="invoice"
            class="modal-header-subtitle"
          >{{ invoice.invoiceNumber }}</span>
        </div>
      </div>
    </template>

    <div
      v-if="invoice"
      class="invoice-preview"
    >
      <!-- Invoice Header -->
      <div class="invoice-preview-header">
        <div class="invoice-brand">
          <img
            :src="faviconLight"
            :alt="whiteLabelConfig.copyright.companyName"
            class="invoice-brand-logo light-only"
          />
          <img
            :src="faviconDark"
            :alt="whiteLabelConfig.copyright.companyName"
            class="invoice-brand-logo dark-only"
          />
          <span class="invoice-brand-name">{{ whiteLabelConfig.copyright.companyName }}</span>
        </div>
        <div class="invoice-meta">
          <div class="invoice-number-display">
            {{ invoice.invoiceNumber }}
          </div>
          <NTag
            :type="(INVOICE_STATUS[invoice.status].color as 'success' | 'warning' | 'error' | 'default')"
            size="small"
          >
            {{ INVOICE_STATUS[invoice.status].label }}
          </NTag>
        </div>
      </div>

      <!-- Billing Info -->
      <div class="invoice-billing-row">
        <div class="invoice-billing-col">
          <div class="invoice-billing-label">
            {{ t('settings.subscription.invoice.billTo') }}
          </div>
          <div class="invoice-billing-value">
            {{ t('settings.subscription.invoice.organization') }}
          </div>
          <div class="invoice-billing-sub">
            {{ invoice.organizationId }}
          </div>
        </div>
        <div
          class="invoice-billing-col"
          style="text-align: right"
        >
          <div class="invoice-billing-label">
            {{ t('settings.subscription.invoice.invoiceDate') }}
          </div>
          <div class="invoice-billing-value">
            {{ formatTimestamp(invoice.createdAt).slice(0, 10) }}
          </div>
          <div
            class="invoice-billing-label"
            style="margin-top: 8px"
          >
            {{ t('settings.subscription.invoice.dueDate') }}
          </div>
          <div class="invoice-billing-value">
            {{ formatTimestamp(invoice.dueDate).slice(0, 10) }}
          </div>
        </div>
      </div>

      <!-- Period -->
      <div class="invoice-period">
        <TfoIcon
          icon="carbon:calendar"
          style="font-size: 14px"
        />
        {{ t('settings.subscription.invoice.billingPeriod') }} {{ formatTimestamp(invoice.periodStart).slice(0, 10) }} — {{
          formatTimestamp(invoice.periodEnd).slice(0, 10) }}
      </div>

      <!-- Line Items Table -->
      <table class="invoice-items-table">
        <thead>
          <tr>
            <th>{{ t('settings.subscription.invoice.description') }}</th>
            <th style="text-align: right">
              {{ t('settings.subscription.invoice.qty') }}
            </th>
            <th style="text-align: right">
              {{ t('settings.subscription.invoice.unitPrice') }}
            </th>
            <th style="text-align: right">
              {{ t('settings.subscription.invoice.amount') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in invoice.lineItems"
            :key="item.id"
          >
            <td>{{ item.description }}</td>
            <td style="text-align: right">
              {{ item.quantity }}
            </td>
            <td style="text-align: right">
              {{ formatPrice(item.unitAmount) }}
            </td>
            <td style="text-align: right">
              {{ formatPrice(item.amount) }}
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Totals -->
      <div class="invoice-totals">
        <div class="invoice-total-row">
          <span>{{ t('settings.subscription.invoice.subtotal') }}</span>
          <span>{{ formatPrice(invoice.subtotal) }}</span>
        </div>
        <div
          v-if="invoice.discount > 0"
          class="invoice-total-row discount"
        >
          <span>{{ t('settings.subscription.invoice.discount') }}</span>
          <span>-{{ formatPrice(invoice.discount) }}</span>
        </div>
        <div
          v-if="invoice.tax > 0"
          class="invoice-total-row"
        >
          <span>{{ t('settings.subscription.invoice.tax', { rate: invoice.taxRate }) }}</span>
          <span>{{ formatPrice(invoice.tax) }}</span>
        </div>
        <div class="invoice-total-row grand-total">
          <span>{{ t('settings.subscription.invoice.total') }}</span>
          <span>{{ invoice.formattedTotal }}</span>
        </div>
        <div
          v-if="invoice.amountDue > 0"
          class="invoice-total-row amount-due"
        >
          <span>{{ t('settings.subscription.invoice.amountDue') }}</span>
          <span>{{ invoice.formattedAmountDue }}</span>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton @click="emit('update:show', false)">
          {{ t('common.close') }}
        </NButton>
        <NButton
          v-if="invoice?.pdfUrl"
          type="primary"
          tag="a"
          :href="invoice.pdfUrl"
          target="_blank"
        >
          <template #icon>
            <TfoIcon icon="carbon:download" />
          </template>
          {{ t('settings.subscription.invoice.downloadPdf') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/subscription/components/InvoicePreviewModal.scss"></style>