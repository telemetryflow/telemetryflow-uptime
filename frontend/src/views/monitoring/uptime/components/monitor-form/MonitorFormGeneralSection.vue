<script setup lang="ts">
/**
 * General tab of the Monitor form: type, name, url, description, check settings, tags.
 */
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { NFormItem, NInput, NInputNumber, NSwitch, NDivider, NTag } from "naive-ui";
import { TfoSelect } from "@/platform";
import type { MonitorType } from "@/types/uptime";
import { MONITOR_TYPES } from "@/types/uptime";
import { brandDefaults } from "@/config";
import type { MonitorForm } from "./useMonitorForm";

defineProps<{
  form: MonitorForm;
}>();

const { t } = useI18n();

const flatTypeOptions = computed(() => {
  const types: MonitorType[] = ["http", "https", "tcp", "ping", "dns", "udp", "smtp", "pop3", "imap", "postgres", "mysql", "mongodb", "redis", "kafka", "rabbitmq", "mqtt", "grpc", "websocket", "ssl_certificate", "docker", "keyword", "json_query", "custom"];
  return types.map(t => ({ label: MONITOR_TYPES[t].label, value: t }));
});

const intervalOptions = computed(() => [
  { label: t("monitoring.uptime.form.intervals.10s"), value: 10 },
  { label: t("monitoring.uptime.form.intervals.20s"), value: 20 },
  { label: t("monitoring.uptime.form.intervals.30s"), value: 30 },
  { label: t("monitoring.uptime.form.intervals.60s"), value: 60 },
  { label: t("monitoring.uptime.form.intervals.120s"), value: 120 },
  { label: t("monitoring.uptime.form.intervals.180s"), value: 180 },
  { label: t("monitoring.uptime.form.intervals.300s"), value: 300 },
  { label: t("monitoring.uptime.form.intervals.600s"), value: 600 },
  { label: t("monitoring.uptime.form.intervals.1800s"), value: 1800 },
  { label: t("monitoring.uptime.form.intervals.3600s"), value: 3600 },
]);

const newTagValue = ref("");

function addTag(form: MonitorForm) {
  const tag = newTagValue.value.trim();
  if (tag && !form.tags.includes(tag)) {
    form.tags.push(tag);
  }
  newTagValue.value = "";
}
</script>

<template>
  <div>
    <NFormItem
      :label="t('monitoring.uptime.form.fields.monitorType')"
      path="type"
    >
      <TfoSelect
        v-model:value="form.type"
        :options="flatTypeOptions"
        :placeholder="t('monitoring.uptime.form.placeholders.selectType')"
      />
    </NFormItem>

    <NFormItem
      :label="t('monitoring.uptime.form.fields.friendlyName')"
      path="name"
    >
      <NInput
        v-model:value="form.name"
        :placeholder="t('monitoring.uptime.form.placeholders.friendlyName')"
      />
    </NFormItem>

    <NFormItem
      :label="t('monitoring.uptime.form.fields.urlHost')"
      path="url"
    >
      <NInput
        v-model:value="form.url"
        :placeholder="brandDefaults.exampleUrl('api', '/health')"
      />
    </NFormItem>

    <NFormItem :label="t('monitoring.uptime.form.fields.descriptionOptional')">
      <NInput
        v-model:value="form.description"
        type="textarea"
        :placeholder="t('monitoring.uptime.form.placeholders.description')"
        :autosize="{ minRows: 2, maxRows: 4 }"
      />
    </NFormItem>

    <NDivider style="margin: 12px 0">
      {{ t('monitoring.uptime.form.sections.checkSettings') }}
    </NDivider>

    <div class="form-row">
      <NFormItem :label="t('monitoring.uptime.form.fields.heartbeatInterval')">
        <TfoSelect
          v-model:value="form.interval"
          :options="intervalOptions"
          style="width: 100%"
        />
      </NFormItem>
      <NFormItem :label="t('monitoring.uptime.form.fields.requestTimeout')">
        <NInputNumber
          v-model:value="form.timeout"
          :min="5"
          :max="300"
          style="width: 100%"
        >
          <template #suffix>
            {{ t('monitoring.uptime.form.secSuffix') }}
          </template>
        </NInputNumber>
      </NFormItem>
    </div>

    <div class="form-row">
      <NFormItem :label="t('monitoring.uptime.form.fields.retries')">
        <NInputNumber
          v-model:value="form.retries"
          :min="0"
          :max="10"
          style="width: 100%"
        />
      </NFormItem>
      <NFormItem :label="t('monitoring.uptime.form.fields.resendIfChanged')">
        <div class="switch-align">
          <NSwitch />
        </div>
      </NFormItem>
    </div>

    <NFormItem :label="t('monitoring.uptime.form.fields.tags')">
      <div class="tags-input-wrapper">
        <div class="tags-display">
          <NTag
            v-for="(tag, index) in form.tags"
            :key="`${tag}-${index}`"
            closable
            :bordered="false"
            size="medium"
            class="tag-item"
            @close="form.tags.splice(index, 1)"
          >
            {{ tag }}
          </NTag>
          <NInput
            v-model:value="newTagValue"
            size="small"
            :placeholder="t('monitoring.uptime.form.placeholders.enterTag')"
            class="tag-input-inline"
            @keyup.enter="addTag(form)"
          />
        </div>
      </div>
    </NFormItem>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorFormModal.scss"></style>
