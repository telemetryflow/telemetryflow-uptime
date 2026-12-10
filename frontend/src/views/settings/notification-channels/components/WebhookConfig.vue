<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { brandDefaults } from "@/config";
import { TfoSelect } from "@/platform";

const { t } = useI18n();

export interface WebhookConfigModel {
  url: string;
  method: "POST" | "PUT" | "PATCH" | "GET";
  contentType: "json" | "form" | "text";
  authType: "none" | "basic" | "bearer" | "apikey";
  authToken: string;
  basicUsername: string;
  basicPassword: string;
  apiKeyHeader: string;
  apiKeyValue: string;
  signingSecret: string;
  signingHeader: string;
  headers: string;
  bodyTemplate: string;
  retryCount: number;
}

const methodOptions = [
  { label: "POST", value: "POST" },
  { label: "PUT", value: "PUT" },
  { label: "PATCH", value: "PATCH" },
  { label: "GET", value: "GET" },
];

const contentTypeOptions = computed(() => [
  { label: t("settings.notifications.webhook.contentType.json"), value: "json" },
  { label: t("settings.notifications.webhook.contentType.form"), value: "form" },
  { label: t("settings.notifications.webhook.contentType.text"), value: "text" },
]);

const authOptions = computed(() => [
  { label: t("settings.notifications.webhook.auth.none"), value: "none" },
  { label: t("settings.notifications.webhook.auth.bearer"), value: "bearer" },
  { label: t("settings.notifications.webhook.auth.basic"), value: "basic" },
  { label: t("settings.notifications.webhook.auth.apikey"), value: "apikey" },
]);

const retryOptions = computed(() => [
  { label: t("settings.notifications.webhook.retry.none"), value: 0 },
  { label: t("settings.notifications.webhook.retry.count", { n: 1 }, 1), value: 1 },
  { label: t("settings.notifications.webhook.retry.count", { n: 2 }, 2), value: 2 },
  { label: t("settings.notifications.webhook.retry.count", { n: 3 }, 3), value: 3 },
]);

const templateVars = [
  "{{alertName}}", "{{severity}}", "{{status}}", "{{message}}",
  "{{currentValue}}", "{{threshold}}", "{{timestamp}}", "{{fingerprint}}",
];

const props = defineProps<{ modelValue: WebhookConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: WebhookConfigModel): void;
}>();

function update(partial: Partial<WebhookConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <!-- URL + Method + Content-Type -->
  <n-form-item :label="`${t('settings.notifications.webhook.url')} *`">
    <n-input
      :value="modelValue.url"
      :placeholder="brandDefaults.exampleUrl('api', '/webhook')"
      @update:value="update({ url: $event })"
    />
  </n-form-item>

  <div class="form-row">
    <n-form-item :label="t('settings.notifications.webhook.method')">
      <TfoSelect
        :value="modelValue.method"
        :options="methodOptions"
        @update:value="update({ method: $event })"
      />
    </n-form-item>
    <n-form-item :label="t('settings.notifications.webhook.contentTypeLabel')">
      <TfoSelect
        :value="modelValue.contentType"
        :options="contentTypeOptions"
        @update:value="update({ contentType: $event })"
      />
    </n-form-item>
  </div>

  <!-- Authentication -->
  <n-divider style="margin: 8px 0">
    {{ t('settings.notifications.webhook.authentication') }}
  </n-divider>

  <n-form-item :label="t('settings.notifications.webhook.authType')">
    <TfoSelect
      :value="modelValue.authType"
      :options="authOptions"
      @update:value="update({ authType: $event })"
    />
  </n-form-item>

  <!-- Bearer -->
  <n-form-item
    v-if="modelValue.authType === 'bearer'"
    :label="t('settings.notifications.webhook.bearerToken')"
  >
    <n-input
      :value="modelValue.authToken"
      type="password"
      show-password-on="mousedown"
      placeholder="eyJhbGciOiJIUzI1NiJ9..."
      @update:value="update({ authToken: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:locked" />
      </template>
    </n-input>
  </n-form-item>

  <!-- Basic Auth -->
  <template v-if="modelValue.authType === 'basic'">
    <div class="form-row">
      <n-form-item :label="t('settings.notifications.webhook.username')">
        <n-input
          :value="modelValue.basicUsername"
          :placeholder="t('settings.notifications.webhook.username')"
          @update:value="update({ basicUsername: $event })"
        />
      </n-form-item>
      <n-form-item :label="t('settings.notifications.webhook.password')">
        <n-input
          :value="modelValue.basicPassword"
          type="password"
          show-password-on="mousedown"
          :placeholder="t('settings.notifications.webhook.password')"
          @update:value="update({ basicPassword: $event })"
        >
          <template #suffix>
            <TfoIcon icon="carbon:locked" />
          </template>
        </n-input>
      </n-form-item>
    </div>
  </template>

  <!-- API Key -->
  <template v-if="modelValue.authType === 'apikey'">
    <div class="form-row">
      <n-form-item :label="t('settings.notifications.webhook.headerName')">
        <n-input
          :value="modelValue.apiKeyHeader"
          placeholder="X-Api-Key"
          @update:value="update({ apiKeyHeader: $event })"
        />
      </n-form-item>
      <n-form-item :label="t('settings.notifications.webhook.apiKeyValue')">
        <n-input
          :value="modelValue.apiKeyValue"
          type="password"
          show-password-on="mousedown"
          placeholder="your-api-key"
          @update:value="update({ apiKeyValue: $event })"
        >
          <template #suffix>
            <TfoIcon icon="carbon:locked" />
          </template>
        </n-input>
      </n-form-item>
    </div>
    <p class="form-hint">
      Sent as: <code>{{ modelValue.apiKeyHeader || "X-Api-Key" }}: {value}</code>
    </p>
  </template>

  <!-- Signing -->
  <n-divider style="margin: 8px 0">
    {{ t('settings.notifications.webhook.signing') }}
  </n-divider>

  <div class="form-row">
    <n-form-item :label="t('settings.notifications.webhook.signingSecret')">
      <n-input
        :value="modelValue.signingSecret"
        type="password"
        show-password-on="mousedown"
        placeholder="your-webhook-secret"
        @update:value="update({ signingSecret: $event })"
      >
        <template #suffix>
          <TfoIcon icon="carbon:locked" />
        </template>
      </n-input>
    </n-form-item>
    <n-form-item :label="t('settings.notifications.webhook.signatureHeader')">
      <n-input
        :value="modelValue.signingHeader"
        placeholder="X-Webhook-Signature"
        @update:value="update({ signingHeader: $event })"
      />
    </n-form-item>
  </div>
  <p class="form-hint">
    Signs the payload with HMAC-SHA256. Sent as:
    <code>{{ modelValue.signingHeader || "X-Webhook-Signature" }}: sha256={hash}</code>
  </p>

  <!-- Custom Headers -->
  <n-divider style="margin: 8px 0">
    {{ t('settings.notifications.webhook.customHeaders') }}
  </n-divider>

  <n-form-item :label="t('settings.notifications.webhook.additionalHeaders')">
    <n-input
      :value="modelValue.headers"
      type="textarea"
      placeholder="{&quot;X-Custom-Header&quot;: &quot;value&quot;, &quot;X-Source&quot;: &quot;TelemetryFlow&quot;}"
      :autosize="{ minRows: 2, maxRows: 4 }"
      @update:value="update({ headers: $event })"
    />
  </n-form-item>

  <!-- Body Template -->
  <n-divider style="margin: 8px 0">
    {{ t('settings.notifications.webhook.requestBody') }}
  </n-divider>

  <n-form-item :label="t('settings.notifications.webhook.customBodyTemplate')">
    <n-input
      :value="modelValue.bodyTemplate"
      type="textarea"
      placeholder="{&quot;alert&quot;: &quot;{{alertName}}&quot;, &quot;severity&quot;: &quot;{{severity}}&quot;, &quot;status&quot;: &quot;{{status}}&quot;, &quot;message&quot;: &quot;{{message}}&quot;, &quot;value&quot;: {{currentValue}}, &quot;threshold&quot;: {{threshold}}}"
      :autosize="{ minRows: 4, maxRows: 10 }"
      @update:value="update({ bodyTemplate: $event })"
    />
    <template #feedback>
      <p
        class="form-hint"
        style="margin-top: 4px"
      >
        {{ t('settings.notifications.webhook.bodyTemplateHint') }}
        <n-space
          :size="4"
          style="display: inline-flex; flex-wrap: wrap; margin-top: 4px"
        >
          <n-tag
            v-for="v in templateVars"
            :key="v"
            size="small"
            :bordered="false"
            style="font-family: monospace; font-size: 11px; cursor: pointer"
            @click="update({ bodyTemplate: modelValue.bodyTemplate + v })"
          >
            {{ v }}
          </n-tag>
        </n-space>
      </p>
    </template>
  </n-form-item>

  <!-- Advanced -->
  <n-divider style="margin: 8px 0">
    {{ t('settings.notifications.webhook.advanced') }}
  </n-divider>

  <n-form-item :label="t('settings.notifications.webhook.retryOnFailure')">
    <TfoSelect
      :value="modelValue.retryCount"
      :options="retryOptions"
      style="max-width: 200px"
      @update:value="update({ retryCount: $event })"
    />
  </n-form-item>
</template>
