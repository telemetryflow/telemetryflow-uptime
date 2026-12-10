<script setup lang="ts">
/**
 * HTTP Options tab of the Monitor form: method, body, headers, authentication.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NFormItem, NInput, NDivider } from "naive-ui";
import { TfoSelect } from "@/platform";
import { brandDefaults } from "@/config";
import type { MonitorForm } from "./useMonitorForm";

defineProps<{
  form: MonitorForm;
}>();

const { t } = useI18n();

const httpMethodOptions = [
  { label: "GET", value: "GET" },
  { label: "POST", value: "POST" },
  { label: "PUT", value: "PUT" },
  { label: "PATCH", value: "PATCH" },
  { label: "DELETE", value: "DELETE" },
  { label: "HEAD", value: "HEAD" },
  { label: "OPTIONS", value: "OPTIONS" },
];

const bodyEncodingOptions = computed(() => [
  { label: "JSON", value: "json" },
  { label: "XML", value: "xml" },
  { label: t("monitoring.uptime.form.bodyEncoding.form"), value: "form" },
  { label: t("monitoring.uptime.form.bodyEncoding.raw"), value: "raw" },
]);

const authMethodOptions = computed(() => [
  { label: t("common.none"), value: "none" },
  { label: t("monitoring.uptime.form.authMethods.basic"), value: "basic" },
  { label: t("monitoring.uptime.form.authMethods.bearer"), value: "bearer" },
  { label: t("monitoring.uptime.form.authMethods.apiKey"), value: "api_key" },
  { label: t("monitoring.uptime.form.authMethods.digest"), value: "digest" },
  { label: t("monitoring.uptime.form.authMethods.ntlm"), value: "ntlm" },
  { label: t("monitoring.uptime.form.authMethods.oauth2"), value: "oauth2" },
]);

const apiKeyLocationOptions = computed(() => [
  { label: t("monitoring.uptime.form.apiKeyLocation.header"), value: "header" },
  { label: t("monitoring.uptime.form.apiKeyLocation.query"), value: "query" },
]);
</script>

<template>
  <div>
    <NFormItem :label="t('monitoring.uptime.form.fields.httpMethod')">
      <TfoSelect
        v-model:value="form.httpMethod"
        :options="httpMethodOptions"
      />
    </NFormItem>

    <div class="form-row">
      <NFormItem :label="t('monitoring.uptime.form.fields.bodyEncoding')">
        <TfoSelect
          v-model:value="form.httpBodyEncoding"
          :options="bodyEncodingOptions"
        />
      </NFormItem>
    </div>

    <NFormItem :label="t('monitoring.uptime.form.fields.body')">
      <NInput
        v-model:value="form.httpBody"
        type="textarea"
        placeholder="Example:
{
  &quot;key&quot;: &quot;value&quot;
}"
        :autosize="{ minRows: 4, maxRows: 6 }"
        style="font-family: monospace"
      />
    </NFormItem>

    <NFormItem :label="t('monitoring.uptime.form.fields.headers')">
      <NInput
        v-model:value="form.httpHeaders"
        type="textarea"
        placeholder="Example:
{
  &quot;HeaderName&quot;: &quot;HeaderValue&quot;
}"
        :autosize="{ minRows: 4, maxRows: 6 }"
        style="font-family: monospace"
      />
    </NFormItem>

    <NDivider style="margin: 16px 0">
      {{ t('monitoring.uptime.form.sections.authentication') }}
    </NDivider>

    <NFormItem :label="t('monitoring.uptime.form.fields.method')">
      <TfoSelect
        v-model:value="form.authMethod"
        :options="authMethodOptions"
      />
    </NFormItem>

    <!-- Basic Auth -->
    <template
      v-if="form.authMethod === 'basic' || form.authMethod === 'digest' || form.authMethod === 'ntlm'"
    >
      <NFormItem :label="t('monitoring.uptime.form.fields.username')">
        <NInput
          v-model:value="form.authUsername"
          :placeholder="t('monitoring.uptime.form.placeholders.enterUsername')"
        />
      </NFormItem>
      <NFormItem :label="t('monitoring.uptime.form.fields.password')">
        <NInput
          v-model:value="form.authPassword"
          type="password"
          show-password-on="click"
          :placeholder="t('monitoring.uptime.form.placeholders.enterPassword')"
        />
      </NFormItem>
    </template>

    <!-- Bearer Token -->
    <template v-if="form.authMethod === 'bearer'">
      <NFormItem :label="t('monitoring.uptime.form.fields.token')">
        <NInput
          v-model:value="form.authBearerToken"
          type="password"
          show-password-on="click"
          :placeholder="t('monitoring.uptime.form.placeholders.enterBearerToken')"
        />
        <template #feedback>
          <span class="form-hint">{{ t('monitoring.uptime.form.hints.bearerToken') }}</span>
        </template>
      </NFormItem>
    </template>

    <!-- API Key -->
    <template v-if="form.authMethod === 'api_key'">
      <div class="form-row">
        <NFormItem :label="t('monitoring.uptime.form.fields.keyName')">
          <NInput
            v-model:value="form.authApiKeyHeader"
            placeholder="X-API-Key"
          />
        </NFormItem>
        <NFormItem :label="t('monitoring.uptime.form.fields.location')">
          <TfoSelect
            v-model:value="form.authApiKeyLocation"
            :options="apiKeyLocationOptions"
          />
        </NFormItem>
      </div>
      <NFormItem :label="t('monitoring.uptime.form.fields.keyValue')">
        <NInput
          v-model:value="form.authApiKeyValue"
          type="password"
          show-password-on="click"
          :placeholder="t('monitoring.uptime.form.placeholders.enterApiKeyValue')"
        />
      </NFormItem>
    </template>

    <!-- OAuth 2.0 -->
    <template v-if="form.authMethod === 'oauth2'">
      <NFormItem :label="t('monitoring.uptime.form.fields.tokenUrl')">
        <NInput
          v-model:value="form.authOAuth2TokenUrl"
          :placeholder="brandDefaults.exampleUrl('auth', '/oauth/token')"
        />
      </NFormItem>
      <div class="form-row">
        <NFormItem :label="t('monitoring.uptime.form.fields.clientId')">
          <NInput
            v-model:value="form.authOAuth2ClientId"
            placeholder="client_id"
          />
        </NFormItem>
        <NFormItem :label="t('monitoring.uptime.form.fields.clientSecret')">
          <NInput
            v-model:value="form.authOAuth2ClientSecret"
            type="password"
            show-password-on="click"
            placeholder="client_secret"
          />
        </NFormItem>
      </div>
      <NFormItem :label="t('monitoring.uptime.form.fields.scopeOptional')">
        <NInput
          v-model:value="form.authOAuth2Scope"
          placeholder="read write"
        />
        <template #feedback>
          <span class="form-hint">{{ t('monitoring.uptime.form.hints.scopes') }}</span>
        </template>
      </NFormItem>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorFormModal.scss"></style>
