<script setup lang="ts">
import { ref, watch, computed } from "vue";
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NCheckboxGroup,
  NCheckbox,
  NButton,
  NSpace,
  NDivider,
  NText,
  useMessage,
} from "naive-ui";
import type { FormInst } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSelect } from "@/platform";
import { apiKeysApi } from "@/api/apikeys";
import { copyToClipboard } from "@/utils/clipboard";
import type { CreateApiKeyRequest } from "@/types/apikey";
import {
  API_KEY_TYPES,
  API_KEY_PERMISSIONS,
  API_KEY_SCOPES,
} from "@/types/apikey";
import { useApiKeysState } from "../useApiKeysState";
import ApiKeyImplementationGuide from "./ApiKeyImplementationGuide.vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

type ApiKeyFormTab = "general" | "permissions" | "scopes";

const {
  showCreateModal,
  createdKeys,
  fetchApiKeys,
} = useApiKeysState();

const message = useMessage();

const createFormRef = ref<FormInst | null>(null);
const createLoading = ref(false);
const activeCreateTab = ref<ApiKeyFormTab>("general");
const guideRef = ref<InstanceType<typeof ApiKeyImplementationGuide> | null>(null);

const formTabs = computed<{ key: ApiKeyFormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("settings.apiKeys.form.tabs.general"), icon: "carbon:settings" },
  { key: "permissions", label: t("settings.apiKeys.form.tabs.permissions"), icon: "carbon:locked" },
  { key: "scopes", label: t("settings.apiKeys.form.tabs.scopes"), icon: "carbon:catalog" },
]);

const tabDescriptions = computed<Record<ApiKeyFormTab, string>>(() => ({
  general: t("settings.apiKeys.form.desc.general"),
  permissions: t("settings.apiKeys.form.desc.permissions"),
  scopes: t("settings.apiKeys.form.desc.scopes"),
}));

const createForm = ref<CreateApiKeyRequest>({
  name: "",
  description: "",
  keyType: "standard",
  permissions: ["read:telemetry"],
  scopes: ["metrics", "logs", "traces"],
  rateLimit: 1000,
});

const createRules = computed(() => ({
  name: [{ required: true, message: t("settings.apiKeys.form.validation.nameRequired"), trigger: "blur" }],
}));

// Reset form + guide whenever the modal opens (false → true)
watch(showCreateModal, (open) => {
  if (open) {
    activeCreateTab.value = "general";
    createForm.value = {
      name: "",
      description: "",
      keyType: "standard",
      permissions: ["read:telemetry"],
      scopes: ["metrics", "logs", "traces"],
      rateLimit: 1000,
    };
    guideRef.value?.resetGuide();
  }
});

async function handleCreate() {
  try {
    await createFormRef.value?.validate();
  } catch {
    return;
  }

  createLoading.value = true;
  try {
    const result = await apiKeysApi.createApiKey(createForm.value);
    createdKeys.value = {
      rawApiKeyId: result.rawApiKeyId,
      rawApiKeySecret: result.rawApiKeySecret,
      rawEncryptKey: result.rawEncryptKey,
    };
    message.success(t("settings.apiKeys.form.messages.created"));
    fetchApiKeys();
  } catch (error) {
    message.error(t("settings.apiKeys.form.messages.createFailed"));
    console.error(error);
  } finally {
    createLoading.value = false;
  }
}

function handleCopyKey(key: string, label: string) {
  copyToClipboard(key);
  message.success(t("settings.apiKeys.form.messages.copied", { label }));
}

function closeCreateModal() {
  showCreateModal.value = false;
  createdKeys.value = null;
}
</script>

<template>
  <NModal
    v-model:show="showCreateModal"
    preset="card"
    :title="t('settings.apiKeys.create.title')"
    :style="{ maxWidth: '860px', width: '95vw', maxHeight: '950px' }"
    :content-style="{
      overflowY: 'auto',
      maxHeight: 'calc(950px - 56px)',
      padding: '20px 24px',
    }"
    :mask-closable="!createdKeys"
    :closable="!createdKeys"
  >
    <!-- Form State -->
    <div v-if="!createdKeys">
      <NForm
        ref="createFormRef"
        :model="createForm"
        :rules="createRules"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeCreateTab"
          :tabs="formTabs"
          :descriptions="tabDescriptions"
          boxed
        >
          <!-- General Tab -->
          <template #general>
                <NFormItem
                  :label="t('settings.apiKeys.form.labels.name')"
                  path="name"
                >
                  <NInput
                    v-model:value="createForm.name"
                    :placeholder="t('settings.apiKeys.form.placeholders.name')"
                  />
                </NFormItem>

                <NFormItem
                  :label="t('settings.apiKeys.form.labels.description')"
                  path="description"
                >
                  <NInput
                    v-model:value="createForm.description"
                    type="textarea"
                    :placeholder="t('settings.apiKeys.form.placeholders.description')"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                  />
                </NFormItem>

                <NFormItem
                  :label="t('settings.apiKeys.form.labels.keyType')"
                  path="keyType"
                >
                  <TfoSelect
                    v-model:value="createForm.keyType"
                    :options="
                      Object.entries(API_KEY_TYPES).map(([k, v]) => ({
                        label: v.label,
                        value: k,
                      }))
                    "
                  />
                </NFormItem>

                <NFormItem
                  :label="t('settings.apiKeys.form.labels.rateLimit')"
                  path="rateLimit"
                >
                  <NInputNumber
                    v-model:value="createForm.rateLimit"
                    :min="1"
                    :max="100000"
                    style="width: 200px"
                  >
                    <template #suffix>
                      {{ t('settings.apiKeys.form.suffix.reqPerMin') }}
                    </template>
                  </NInputNumber>
                </NFormItem>
              </template>

          <!-- Permissions Tab -->
          <template #permissions>
                <p class="section-hint">
                  {{ t('settings.apiKeys.form.hints.permissions') }}
                </p>
                <NCheckboxGroup v-model:value="createForm.permissions">
                  <div class="checkbox-list">
                    <NCheckbox
                      v-for="perm in API_KEY_PERMISSIONS"
                      :key="perm.value"
                      :value="perm.value"
                      class="checkbox-item"
                    >
                      <div class="checkbox-content">
                        <span class="checkbox-label">{{ perm.label }}</span>
                        <code class="checkbox-code">{{ perm.value }}</code>
                      </div>
                    </NCheckbox>
                  </div>
                </NCheckboxGroup>
              </template>

          <!-- Scopes Tab -->
          <template #scopes>
                <p class="section-hint">
                  {{ t('settings.apiKeys.form.desc.scopes') }}
                </p>
                <NCheckboxGroup v-model:value="createForm.scopes">
                  <div class="checkbox-list">
                    <NCheckbox
                      v-for="scope in API_KEY_SCOPES"
                      :key="scope.value"
                      :value="scope.value"
                      class="checkbox-item"
                    >
                      <div class="checkbox-content">
                        <span class="checkbox-label">{{ scope.label }}</span>
                        <code class="checkbox-code">{{ scope.value }}</code>
                      </div>
                    </NCheckbox>
                  </div>
                </NCheckboxGroup>
          </template>
        </TfoVerticalTabs>
      </NForm>
    </div>

    <!-- Key Created State -->
    <div v-else>
      <div class="rotate-keys-alert">
        <TfoIcon
          icon="carbon:warning-filled"
          class="rotate-keys-alert__icon"
        />
        <div class="rotate-keys-alert__body">
          <div class="rotate-keys-alert__title">
            {{ t('settings.apiKeys.create.alertTitle') }}
          </div>
          <div class="rotate-keys-alert__content">
            {{ t('settings.apiKeys.create.alertContent') }}
          </div>
        </div>
      </div>

      <div class="key-display-card">
        <div class="key-display-card__header">
          {{ t('settings.apiKeys.create.keyIdHeader') }}
        </div>
        <div class="key-display-card__content">
          <code class="key-display-card__value">{{
            createdKeys.rawApiKeyId
          }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopyKey(createdKeys.rawApiKeyId, t('settings.apiKeys.create.copyApiKeyId'))"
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
          {{ t('settings.apiKeys.create.keySecretHeader') }}
        </div>
        <div class="key-display-card__content">
          <code class="key-display-card__value">{{
            createdKeys.rawApiKeySecret
          }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopyKey(createdKeys.rawApiKeySecret, t('settings.apiKeys.create.copyApiKeySecret'))"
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
          {{ t('settings.apiKeys.create.encryptKeyHeader') }}
        </div>
        <div class="key-display-card__content">
          <code class="key-display-card__value">{{
            createdKeys.rawEncryptKey
          }}</code>
          <NButton
            size="small"
            quaternary
            @click="handleCopyKey(createdKeys.rawEncryptKey, t('settings.apiKeys.create.copyEncryptKey'))"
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

      <!-- Implementation Guide -->
      <NDivider style="margin: 20px 0 12px">
        <NText
          depth="3"
          style="
            font-size: 11px;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          "
        >
          {{ t('settings.apiKeys.create.quickSetup') }}
        </NText>
      </NDivider>

      <ApiKeyImplementationGuide
        ref="guideRef"
        mode="create"
        :keys="createdKeys"
      />

      <NDivider style="margin: 20px 0 12px" />
      <NSpace justify="end">
        <NButton
          type="primary"
          @click="closeCreateModal"
        >
          {{ t('settings.apiKeys.create.savedButton') }}
        </NButton>
      </NSpace>
    </div>
    <template #action>
      <div
        v-if="!createdKeys"
        class="tfo-modal-footer"
      >
        <NButton
          type="primary"
          ghost
          @click="showCreateModal = false"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </NButton>
        <NButton
          type="primary"
          :disabled="!createForm.name.trim()"
          :loading="createLoading"
          @click="handleCreate"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ t('settings.apiKeys.create.button') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyCreateModal.scss"></style>
