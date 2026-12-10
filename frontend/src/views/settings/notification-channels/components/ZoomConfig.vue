<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

const { t } = useI18n();

export interface ZoomConfigModel {
  webhookUrl: string;
  authToken: string;
  botJid: string;
  headers: string;
}

const props = defineProps<{ modelValue: ZoomConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: ZoomConfigModel): void;
}>();

function update(partial: Partial<ZoomConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <n-form-item :label="`${t('settings.notifications.zoom.webhookUrl')} *`">
    <n-input
      :value="modelValue.webhookUrl"
      placeholder="https://integrations.zoom.us/chat/webhooks/incomingwebhook/..."
      @update:value="update({ webhookUrl: $event })"
    />
    <template #feedback>
      <p class="form-hint">
        {{ t('settings.notifications.zoom.webhookHint') }}
      </p>
    </template>
  </n-form-item>

  <n-form-item :label="t('settings.notifications.zoom.authToken')">
    <n-input
      :value="modelValue.authToken"
      type="password"
      show-password-on="mousedown"
      :placeholder="t('settings.notifications.zoom.authTokenPlaceholder')"
      @update:value="update({ authToken: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:locked" />
      </template>
    </n-input>
    <template #feedback>
      <p class="form-hint">
        Sent as <code>Authorization: Bearer {token}</code>. Leave empty if you already set <code>Authorization</code> in Additional Headers.
      </p>
    </template>
  </n-form-item>

  <n-form-item :label="t('settings.notifications.zoom.botJid')">
    <n-input
      :value="modelValue.botJid"
      placeholder="bot@xmpp.zoom.us"
      @update:value="update({ botJid: $event })"
    />
    <template #feedback>
      <p class="form-hint">
        {{ t('settings.notifications.zoom.botJidHint') }}
      </p>
    </template>
  </n-form-item>

  <n-form-item :label="t('settings.notifications.zoom.headers')">
    <n-input
      :value="modelValue.headers"
      type="textarea"
      :autosize="{ minRows: 2, maxRows: 4 }"
      placeholder="{&quot;X-Custom-Header&quot;: &quot;value&quot;}"
      @update:value="update({ headers: $event })"
    />
    <template #feedback>
      <p class="form-hint">
        Extra headers only. <code>Content-Type</code> and <code>Authorization</code> are set automatically — do not duplicate them here.
      </p>
    </template>
  </n-form-item>
</template>
