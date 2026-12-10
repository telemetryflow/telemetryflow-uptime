<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  NModal,
  NButton,
  NDivider,
  NText,
  useMessage,
} from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { copyToClipboard } from "@/utils/clipboard";
import { useApiKeysState } from "../useApiKeysState";
import ApiKeyImplementationGuide from "./ApiKeyImplementationGuide.vue";

const {
  showRotatedKeyModal,
  rotatedKeys,
} = useApiKeysState();

const { t } = useI18n();
const message = useMessage();
const guideRef = ref<InstanceType<typeof ApiKeyImplementationGuide> | null>(null);

// Adapter: convert rotatedKeys shape → KeyParams shape expected by the guide
const guideKeys = computed(() => {
  if (!rotatedKeys.value) return null;
  return {
    rawApiKeyId: rotatedKeys.value.apiKeyId,
    rawApiKeySecret: rotatedKeys.value.rawApiKeySecret,
    rawEncryptKey: rotatedKeys.value.rawEncryptKey,
    apiKeyId: rotatedKeys.value.apiKeyId,
  };
});

// Reset guide tab when modal opens
watch(showRotatedKeyModal, (open) => {
  if (open) {
    guideRef.value?.resetGuide();
  }
});

function handleCopyKey(key: string, label: string) {
  copyToClipboard(key);
  message.success(t("settings.apiKeys.messages.copiedToClipboard", { label }));
}

function closeRotateModal() {
  showRotatedKeyModal.value = false;
  rotatedKeys.value = null;
}
</script>

<template>
  <NModal
    v-model:show="showRotatedKeyModal"
    preset="card"
    :title="t('settings.apiKeys.rotate.modalTitle')"
    :style="{ maxWidth: '860px', width: '95vw', maxHeight: '950px' }"
    :content-style="{
      overflowY: 'auto',
      maxHeight: 'calc(950px - 116px)',
      padding: '20px 24px',
    }"
    :mask-closable="false"
    :closable="false"
  >
    <div class="rotate-keys-alert">
      <TfoIcon
        icon="carbon:warning-filled"
        class="rotate-keys-alert__icon"
      />
      <div class="rotate-keys-alert__body">
        <div class="rotate-keys-alert__title">
          {{ t('settings.apiKeys.rotate.saveTitle') }}
        </div>
        <div class="rotate-keys-alert__content">
          {{ t('settings.apiKeys.rotate.saveContent') }}
        </div>
      </div>
    </div>

    <template v-if="rotatedKeys">
      <div class="key-display-card">
        <div class="key-display-card__header">
          {{ t('settings.apiKeys.rotate.apiKeyIdLabel') }}
        </div>
        <div class="key-display-card__content">
          <code class="key-display-card__value">{{
            rotatedKeys.apiKeyId
          }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopyKey(rotatedKeys.apiKeyId, t('settings.apiKeys.credentials.apiKeyId'))"
          >
            <template #icon>
              <TfoIcon
                icon="carbon:copy"
                style="font-size: 11px"
              />
            </template>
          </NButton>
        </div>
      </div>

      <div class="key-display-card">
        <div class="key-display-card__header">
          {{ t('settings.apiKeys.rotate.apiKeySecretLabel') }}
        </div>
        <div class="key-display-card__content">
          <code class="key-display-card__value">{{
            rotatedKeys.rawApiKeySecret
          }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopyKey(rotatedKeys.rawApiKeySecret, t('settings.apiKeys.credentials.apiKeySecret'))"
          >
            <template #icon>
              <TfoIcon
                icon="carbon:copy"
                style="font-size: 11px"
              />
            </template>
          </NButton>
        </div>
      </div>

      <div class="key-display-card">
        <div class="key-display-card__header">
          Encryption Key (ENCRYPTION_KEY)
        </div>
        <div class="key-display-card__content">
          <code class="key-display-card__value">{{
            rotatedKeys.rawEncryptKey
          }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopyKey(rotatedKeys.rawEncryptKey, 'Encryption Key')"
          >
            <template #icon>
              <TfoIcon
                icon="carbon:copy"
                style="font-size: 11px"
              />
            </template>
          </NButton>
        </div>
      </div>
    </template>

    <!-- Implementation Guide (Rotation) -->
    <template v-if="rotatedKeys">
      <NDivider style="margin: 10px 0 8px">
        <NText
          depth="3"
          style="
            font-size: 10px;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          "
        >
          Update Your Configuration
        </NText>
      </NDivider>

      <ApiKeyImplementationGuide
        ref="guideRef"
        mode="rotate"
        :keys="guideKeys"
      />
    </template>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          type="primary"
          @click="closeRotateModal"
        >
          I've Saved My Keys
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyRotateModal.scss"></style>
