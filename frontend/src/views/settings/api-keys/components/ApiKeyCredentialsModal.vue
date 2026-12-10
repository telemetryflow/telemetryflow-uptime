<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import {
  NModal,
  NAlert,
  NCheckbox,
  NButton,
  NSpace,
} from "naive-ui";
import { copyToClipboard } from "@/utils/clipboard";
import { useMessage } from "naive-ui";

interface Props {
  visible: boolean;
  mode: "create" | "rotate";
  credentials: {
    apiKeyId?: string;
    apiKeySecret: string;
    encryptionKey: string;
  } | null;
}

const props = defineProps<Props>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const message = useMessage();
const confirmed = ref(false);

const title = computed(() =>
  props.mode === "create"
    ? t("settings.apiKeys.credentials.createdTitle")
    : t("settings.apiKeys.credentials.rotatedTitle")
);

function handleCopy(value: string, label: string) {
  copyToClipboard(value);
  message.success(t("settings.apiKeys.messages.copiedToClipboard", { label }));
}

function handleClose() {
  confirmed.value = false;
  emit("close");
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="title"
    :style="{ maxWidth: '560px', width: '95vw' }"
    :mask-closable="false"
    :closable="false"
  >
    <div class="credentials-modal">
      <NAlert
        type="warning"
        :show-icon="true"
        style="margin-bottom: 16px"
      >
        <template #icon>
          <TfoIcon icon="carbon:warning" />
        </template>
        {{ t('settings.apiKeys.credentials.warning') }}
      </NAlert>

      <!-- API Key ID (create only) -->
      <div
        v-if="mode === 'create' && credentials?.apiKeyId"
        class="cred-field"
      >
        <div class="cred-field__label">
          {{ t('settings.apiKeys.credentials.apiKeyId') }}
        </div>
        <div class="cred-field__row">
          <code class="cred-field__value">{{ credentials.apiKeyId }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopy(credentials!.apiKeyId!, t('settings.apiKeys.credentials.apiKeyId'))"
          >
            <template #icon>
              <TfoIcon icon="carbon:copy" />
            </template>
          </NButton>
        </div>
      </div>

      <!-- API Key Secret -->
      <div
        v-if="credentials"
        class="cred-field"
      >
        <div class="cred-field__label">
          {{ t('settings.apiKeys.credentials.apiKeySecret') }}
        </div>
        <div class="cred-field__row">
          <code class="cred-field__value">{{ credentials.apiKeySecret }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopy(credentials.apiKeySecret, t('settings.apiKeys.credentials.apiKeySecret'))"
          >
            <template #icon>
              <TfoIcon icon="carbon:copy" />
            </template>
          </NButton>
        </div>
      </div>

      <!-- Encryption Key -->
      <div
        v-if="credentials"
        class="cred-field"
      >
        <div class="cred-field__label">
          {{ t('settings.apiKeys.credentials.encryptionKey') }}
        </div>
        <div class="cred-field__row">
          <code class="cred-field__value">{{ credentials.encryptionKey }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopy(credentials.encryptionKey, t('settings.apiKeys.credentials.encryptionKey'))"
          >
            <template #icon>
              <TfoIcon icon="carbon:copy" />
            </template>
          </NButton>
        </div>
      </div>

      <div class="cred-confirm">
        <NCheckbox v-model:checked="confirmed">
          {{ t('settings.apiKeys.credentials.savedConfirm') }}
        </NCheckbox>
      </div>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          type="primary"
          :disabled="!confirmed"
          @click="handleClose"
        >
          <template #icon>
            <TfoIcon icon="carbon:checkmark" />
          </template>
          {{ t('common.close') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyCredentialsModal.scss"></style>
