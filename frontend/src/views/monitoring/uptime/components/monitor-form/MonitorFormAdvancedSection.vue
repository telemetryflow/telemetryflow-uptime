<script setup lang="ts">
/**
 * Advanced tab of the Monitor form: SSL cert monitoring, redirects, status codes,
 * special options, and environment.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NFormItem, NInputNumber, NSwitch, NDivider } from "naive-ui";
import { TfoSelect } from "@/platform";
import type { MonitorForm } from "./useMonitorForm";

defineProps<{
  form: MonitorForm;
}>();

const { t } = useI18n();

const environmentOptions = computed(() => [
  { label: t("common.none"), value: "" },
  { label: t("monitoring.uptime.environments.production"), value: "production" },
  { label: t("monitoring.uptime.environments.staging"), value: "staging" },
  { label: t("monitoring.uptime.environments.development"), value: "development" },
  { label: t("monitoring.uptime.environments.internal"), value: "internal" },
]);

// Status code options — grouped: ranges first, then individual codes
const statusCodeOptions = computed(() => [
  // Range categories
  { type: "group", label: t("monitoring.uptime.form.statusCodeGroups.ranges"), key: "ranges", children: [
    { label: "200-299 (2xx Success)", value: "200-299" },
    { label: "300-399 (3xx Redirects)", value: "300-399" },
    { label: "400-499 (4xx Client Errors)", value: "400-499" },
    { label: "500-599 (5xx Server Errors)", value: "500-599" },
  ]},
  // Individual 2xx
  { type: "group", label: t("monitoring.uptime.form.statusCodeGroups.success2xx"), key: "2xx", children: [
    { label: "200 OK", value: "200" },
    { label: "201 Created", value: "201" },
    { label: "202 Accepted", value: "202" },
    { label: "204 No Content", value: "204" },
  ]},
  // Individual 3xx
  { type: "group", label: t("monitoring.uptime.form.statusCodeGroups.redirects3xx"), key: "3xx", children: [
    { label: "301 Moved Permanently", value: "301" },
    { label: "302 Found", value: "302" },
    { label: "304 Not Modified", value: "304" },
    { label: "307 Temporary Redirect", value: "307" },
    { label: "308 Permanent Redirect", value: "308" },
  ]},
  // Individual 4xx
  { type: "group", label: t("monitoring.uptime.form.statusCodeGroups.clientErrors4xx"), key: "4xx", children: [
    { label: "400 Bad Request", value: "400" },
    { label: "401 Unauthorized", value: "401" },
    { label: "403 Forbidden", value: "403" },
    { label: "404 Not Found", value: "404" },
    { label: "429 Too Many Requests", value: "429" },
  ]},
  // Individual 5xx
  { type: "group", label: t("monitoring.uptime.form.statusCodeGroups.serverErrors5xx"), key: "5xx", children: [
    { label: "500 Internal Server Error", value: "500" },
    { label: "502 Bad Gateway", value: "502" },
    { label: "503 Service Unavailable", value: "503" },
    { label: "504 Gateway Timeout", value: "504" },
  ]},
] as any);
</script>

<template>
  <div>
    <NDivider style="margin: 0 0 16px">
      {{ t('monitoring.uptime.form.sections.certificateMonitoring') }}
    </NDivider>

    <NFormItem :label="t('monitoring.uptime.form.fields.certExpiryNotification')">
      <NInputNumber
        v-model:value="form.sslCertExpiryNotify"
        :min="0"
        :max="365"
        style="width: 100%"
      >
        <template #suffix>
          {{ t('monitoring.uptime.form.daysBeforeExpiry') }}
        </template>
      </NInputNumber>
    </NFormItem>

    <NFormItem :label="t('monitoring.uptime.form.fields.ignoreTlsErrors')">
      <NSwitch v-model:value="form.ignoreTlsErrors" />
      <template #feedback>
        <span class="form-hint">{{ t('monitoring.uptime.form.hints.ignoreTls') }}</span>
      </template>
    </NFormItem>

    <NDivider style="margin: 16px 0">
      {{ t('monitoring.uptime.form.sections.httpOptions') }}
    </NDivider>

    <NFormItem :label="t('monitoring.uptime.form.fields.maxRedirects')">
      <NInputNumber
        v-model:value="form.maxRedirects"
        :min="0"
        :max="20"
        style="width: 100%"
      />
    </NFormItem>

    <NFormItem :label="t('monitoring.uptime.form.fields.acceptedStatusCodes')">
      <TfoSelect
        v-model:value="form.acceptedStatusCodes"
        :options="statusCodeOptions"
        multiple
        filterable
        :placeholder="t('monitoring.uptime.form.placeholders.pickStatusCodes')"
      />
      <template #feedback>
        <span class="form-hint">{{ t('monitoring.uptime.form.hints.statusCodes') }}</span>
      </template>
    </NFormItem>

    <NDivider style="margin: 16px 0">
      {{ t('monitoring.uptime.form.sections.specialOptions') }}
    </NDivider>

    <NFormItem :label="t('monitoring.uptime.form.fields.upsideDownMode')">
      <NSwitch v-model:value="form.upsideDown" />
      <template #feedback>
        <span class="form-hint">{{ t('monitoring.uptime.form.hints.upsideDown') }}</span>
      </template>
    </NFormItem>

    <NDivider style="margin: 16px 0">
      {{ t('monitoring.uptime.form.sections.organization') }}
    </NDivider>

    <NFormItem :label="t('monitoring.uptime.form.fields.environment')">
      <TfoSelect
        v-model:value="form.environment"
        :options="environmentOptions"
        :placeholder="t('monitoring.uptime.form.placeholders.selectEnvironment')"
      />
      <template #feedback>
        <span class="form-hint">{{ t('monitoring.uptime.form.hints.environment') }}</span>
      </template>
    </NFormItem>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorFormModal.scss"></style>
