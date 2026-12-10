<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NCheckboxGroup,
  NCheckbox,
  NButton,
  useMessage,
} from "naive-ui";
import type { FormInst } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { apiKeysApi } from "@/api/apikeys";
import type { UpdateApiKeyRequest } from "@/types/apikey";
import {
  API_KEY_PERMISSIONS,
  API_KEY_SCOPES,
} from "@/types/apikey";
import { useApiKeysState } from "../useApiKeysState";

type ApiKeyFormTab = "general" | "permissions" | "scopes";

const {
  showEditModal,
  editingKey,
  fetchApiKeys,
} = useApiKeysState();

const message = useMessage();
const { t } = useI18n();

const editFormRef = ref<FormInst | null>(null);
const editLoading = ref(false);
const activeEditTab = ref<ApiKeyFormTab>("general");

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

const editForm = ref<UpdateApiKeyRequest>({
  name: "",
  description: "",
  permissions: [],
  scopes: [],
  rateLimit: 1000,
});

// Sync local form whenever the modal opens with a new editing key
watch(
  [showEditModal, editingKey],
  ([open, key]) => {
    if (open && key) {
      activeEditTab.value = "general";
      editForm.value = {
        name: key.name,
        description: key.description,
        permissions: [...key.permissions],
        scopes: [...key.scopes],
        rateLimit: key.rateLimit,
        expiresAt: key.expiresAt
          ? new Date(key.expiresAt).toISOString()
          : undefined,
      };
    }
  },
  { immediate: true },
);

async function handleEdit() {
  if (!editingKey.value) return;

  try {
    await editFormRef.value?.validate();
  } catch {
    return;
  }

  editLoading.value = true;
  try {
    await apiKeysApi.updateApiKey(editingKey.value.id, editForm.value);
    message.success(t("settings.apiKeys.form.messages.updated"));
    showEditModal.value = false;
    fetchApiKeys();
  } catch (error) {
    message.error(t("settings.apiKeys.form.messages.updateFailed"));
    console.error(error);
  } finally {
    editLoading.value = false;
  }
}
</script>

<template>
  <NModal
    v-model:show="showEditModal"
    preset="card"
    :style="{ maxWidth: '860px', width: '95vw', maxHeight: '950px' }"
    :content-style="{
      overflowY: 'auto',
      maxHeight: 'calc(950px - 116px)',
      padding: '20px 24px',
    }"
    :segmented="{ footer: 'soft' }"
  >
    <template #header>
      <div class="modal-header">
        <TfoIcon
          icon="carbon:edit"
          class="modal-header-icon"
        />
        <div class="modal-header-text">
          <span class="modal-header-title">{{ t('settings.apiKeys.edit.title') }}</span>
          <span
            v-if="editingKey"
            class="modal-header-subtitle"
          >{{
            editingKey.name
          }}</span>
        </div>
      </div>
    </template>

    <NForm
      ref="editFormRef"
      :model="editForm"
      label-placement="top"
    >
      <TfoVerticalTabs
        v-model="activeEditTab"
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
                  v-model:value="editForm.name"
                  :placeholder="t('settings.apiKeys.form.placeholders.name')"
                />
              </NFormItem>

              <NFormItem
                :label="t('settings.apiKeys.form.labels.description')"
                path="description"
              >
                <NInput
                  v-model:value="editForm.description"
                  type="textarea"
                  :placeholder="t('settings.apiKeys.form.placeholders.description')"
                  :autosize="{ minRows: 2, maxRows: 4 }"
                />
              </NFormItem>

              <NFormItem
                :label="t('settings.apiKeys.form.labels.rateLimit')"
                path="rateLimit"
              >
                <NInputNumber
                  v-model:value="editForm.rateLimit"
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
              <NCheckboxGroup v-model:value="editForm.permissions">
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
              <NCheckboxGroup v-model:value="editForm.scopes">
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

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          type="primary"
          ghost
          @click="showEditModal = false"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </NButton>
        <NButton
          type="primary"
          :loading="editLoading"
          @click="handleEdit"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ t('common.saveChanges') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyEditModal.scss"></style>
