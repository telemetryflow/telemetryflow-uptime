<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMessage, useDialog } from 'naive-ui';
import { authApi } from '@/api/auth';
import { profileApi } from '@/api/profile';
import { useAuthStore } from '@/store';
import { TfoTextInput, TfoButton } from '@/platform';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoCard from '@/platform/components/cards/TfoCard.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { safeImageSrc } from '@/utils/url-safety';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { getApiErrorMessage } from '@/utils/api-error';

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// State
const isChangingPassword = ref(false);
const isMfaEnabled = ref(false);
const isLoadingMfa = ref(false);
const showMfaSetup = ref(false);
const mfaQrCode = ref('');
const mfaSecret = ref('');
const mfaVerifyCode = ref('');
const backupCodes = ref<string[]>([]);
const showBackupCodes = ref(false);

// Password change form
const currentPassword = ref('');
const newPassword = ref('');
const confirmNewPassword = ref('');
const isUpdatingPassword = ref(false);

// Recovery email
const recoveryEmail = ref('');
const isUpdatingRecoveryEmail = ref(false);

onMounted(() => {
  const user = authStore.currentUser;
  if (user) {
    isMfaEnabled.value = (user as unknown as { mfaEnabled?: boolean }).mfaEnabled ?? false;
  }
});

// Password change
function handleChangePassword() {
  isChangingPassword.value = true;
}

function handleCancelPasswordChange() {
  isChangingPassword.value = false;
  currentPassword.value = '';
  newPassword.value = '';
  confirmNewPassword.value = '';
}

async function handleSubmitPasswordChange() {
  if (newPassword.value !== confirmNewPassword.value) {
    message.error(t('account.security.messages.passwordMismatch'));
    return;
  }

  if (newPassword.value.length < 8) {
    message.error(t('account.security.messages.passwordTooShort'));
    return;
  }

  // Mirror the backend complexity rule (ChangePasswordDto @Matches) so the user
  // gets instant feedback instead of a rejected request: upper + lower + number
  // + special char from @$!%*?&#.
  const complexity = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]+$/;
  if (!complexity.test(newPassword.value)) {
    message.error(t('account.security.messages.passwordComplexity'));
    return;
  }

  isUpdatingPassword.value = true;

  try {
    await profileApi.changePassword({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    });
    message.success(t('account.security.messages.passwordChanged'));
    handleCancelPasswordChange();
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.security.messages.passwordChangeFailed')));
  } finally {
    isUpdatingPassword.value = false;
  }
}

// MFA setup
async function handleEnableMfa() {
  isLoadingMfa.value = true;

  try {
    const response = await authApi.enableMFA();
    mfaQrCode.value = safeImageSrc(response.qrCode) ?? '';
    mfaSecret.value = response.secret;
    showMfaSetup.value = true;
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.security.messages.mfaEnableFailed')));
  } finally {
    isLoadingMfa.value = false;
  }
}

async function handleVerifyMfaSetup() {
  if (mfaVerifyCode.value.length !== 6) {
    message.error(t('account.security.messages.invalidCodeLength'));
    return;
  }

  isLoadingMfa.value = true;

  try {
    const response = await authApi.confirmMFA(mfaVerifyCode.value);
    backupCodes.value = response.backupCodes;
    showBackupCodes.value = true;
    isMfaEnabled.value = true;
    showMfaSetup.value = false;
    message.success(t('account.security.messages.mfaEnabled'));
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.security.messages.invalidVerificationCode')));
  } finally {
    isLoadingMfa.value = false;
    mfaVerifyCode.value = '';
  }
}

function handleCancelMfaSetup() {
  showMfaSetup.value = false;
  mfaQrCode.value = '';
  mfaSecret.value = '';
  mfaVerifyCode.value = '';
}

function handleDisableMfa() {
  dialog.warning({
    title: t('account.security.mfa.disableDialog.title'),
    content: t('account.security.mfa.disableDialog.content'),
    positiveText: t('account.security.mfa.disableDialog.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      try {
        isMfaEnabled.value = false;
        message.success(t('account.security.messages.mfaDisabled'));
      } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.security.messages.mfaDisableFailed')));
      }
    },
  });
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
  message.success(t('common.copied'));
}

function copyBackupCodes() {
  const codes = backupCodes.value.join('\n');
  navigator.clipboard.writeText(codes);
  message.success(t('account.security.messages.backupCodesCopied'));
}

function handleCloseBackupCodes() {
  showBackupCodes.value = false;
  backupCodes.value = [];
}

// Recovery email
async function handleSaveRecoveryEmail() {
  if (!recoveryEmail.value) return;

  isUpdatingRecoveryEmail.value = true;

  try {
    await profileApi.updateRecoveryEmail({
      recoveryEmail: recoveryEmail.value,
    });
    message.success(t('account.security.messages.recoveryEmailUpdated'));
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.security.messages.recoveryEmailUpdateFailed')));
  } finally {
    isUpdatingRecoveryEmail.value = false;
  }
}
</script>

<template>
  <div class="page account-security-page">
    <TfoPageHeader
      :title="t('account.security.title')"
      :subtitle="t('account.security.subtitle')"
      icon="lock"
    />

    <div class="settings-container">
      <!-- Password -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #ff6a00 0%, #ee0979 100%)"
            >
              <TfoIcon
                icon="carbon:locked"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.security.password.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.security.password.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <!-- Idle state -->
          <div
            v-if="!isChangingPassword"
            class="setting-item colorful-item"
          >
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #ff6a00 0%, #ee0979 100%)"
            >
              <TfoIcon
                icon="carbon:password"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.security.password.subtitle') }}
              </div>
              <div class="setting-description">
                {{ t('account.security.password.info') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoButton
                variant="primary"
                @click="handleChangePassword"
              >
                <template #icon-left>
                  <TfoIcon icon="edit" />
                </template>
                {{ t('account.security.password.change') }}
              </TfoButton>
            </div>
          </div>

          <!-- Editing state -->
          <template v-else>
            <div class="setting-item setting-item--stacked colorful-item">
              <div class="setting-field-head">
                <div
                  class="setting-icon-box"
                  style="background: linear-gradient(135deg, #ff6a00 0%, #ee0979 100%)"
                >
                  <TfoIcon
                    icon="lock"
                    :width="24"
                    :height="24"
                  />
                </div>
                <div class="setting-info">
                  <div class="setting-label">
                    {{ t('account.security.password.currentLabel') }}
                  </div>
                </div>
              </div>
              <TfoTextInput
                v-model:value="currentPassword"
                type="password"
                :placeholder="t('account.security.password.currentPlaceholder')"
                size="large"
                show-password-on="click"
                class="setting-control-full"
              />
            </div>

            <div class="setting-item setting-item--stacked colorful-item">
              <div class="setting-field-head">
                <div
                  class="setting-icon-box"
                  style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
                >
                  <TfoIcon
                    icon="carbon:password"
                    :width="24"
                    :height="24"
                  />
                </div>
                <div class="setting-info">
                  <div class="setting-label">
                    {{ t('account.security.password.newLabel') }}
                  </div>
                </div>
              </div>
              <TfoTextInput
                v-model:value="newPassword"
                type="password"
                :placeholder="t('account.security.password.newPlaceholder')"
                size="large"
                show-password-on="click"
                class="setting-control-full"
              />
            </div>

            <div class="setting-item setting-item--stacked colorful-item">
              <div class="setting-field-head">
                <div
                  class="setting-icon-box"
                  style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
                >
                  <TfoIcon
                    icon="checkmark"
                    :width="24"
                    :height="24"
                  />
                </div>
                <div class="setting-info">
                  <div class="setting-label">
                    {{ t('account.security.password.confirmLabel') }}
                  </div>
                </div>
              </div>
              <TfoTextInput
                v-model:value="confirmNewPassword"
                type="password"
                :placeholder="t('account.security.password.confirmPlaceholder')"
                size="large"
                show-password-on="click"
                class="setting-control-full"
              />
            </div>

            <div class="setting-item setting-item--actions">
              <div class="setting-control">
                <TfoButton
                  variant="secondary"
                  @click="handleCancelPasswordChange"
                >
                  {{ t('common.cancel') }}
                </TfoButton>
                <TfoButton
                  variant="primary"
                  :loading="isUpdatingPassword"
                  @click="handleSubmitPasswordChange"
                >
                  {{ t('account.security.password.update') }}
                </TfoButton>
              </div>
            </div>
          </template>
        </div>
      </n-card>

      <!-- Two-Factor Authentication -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="carbon:security"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.security.mfa.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.security.mfa.subtitle') }}
              </div>
            </div>
            <div class="header-actions">
              <TfoBadge :variant="isMfaEnabled ? 'success' : 'default'">
                {{ isMfaEnabled ? t('account.security.mfa.enabled') : t('account.security.mfa.disabled') }}
              </TfoBadge>
            </div>
          </div>
        </template>

        <!-- Idle state -->
        <div
          v-if="!showMfaSetup && !showBackupCodes"
          class="settings-section"
        >
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="carbon:security-services"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ isMfaEnabled ? t('account.security.mfa.active') : t('account.security.mfa.subtitle') }}
              </div>
              <div class="setting-description">
                {{ t('account.security.mfa.info') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoButton
                v-if="isMfaEnabled"
                variant="danger"
                @click="handleDisableMfa"
              >
                {{ t('account.security.mfa.disable') }}
              </TfoButton>
              <TfoButton
                v-else
                variant="primary"
                :loading="isLoadingMfa"
                @click="handleEnableMfa"
              >
                <template #icon-left>
                  <TfoIcon icon="lock" />
                </template>
                {{ t('account.security.mfa.enable') }}
              </TfoButton>
            </div>
          </div>
        </div>

        <!-- MFA Setup -->
        <div
          v-else-if="showMfaSetup"
          class="mfa-setup-content"
        >
          <TfoCard :title="t('account.security.mfa.setup.instructionsTitle')">
            <ol class="list-decimal list-inside text-sm flex flex-col gap-1">
              <li>
                {{ t('account.security.mfa.setup.instructionDownload') }}
                <ul class="list-disc list-inside ml-3 mt-0.5">
                  <li><strong>Google Authenticator</strong> (iOS/Android)</li>
                  <li><strong>Microsoft Authenticator</strong> (iOS/Android)</li>
                  <li><strong>Authy</strong> (iOS/Android/Desktop)</li>
                </ul>
              </li>
              <li>{{ t('account.security.mfa.setup.instructionScan') }}</li>
              <li>{{ t('account.security.mfa.setup.instructionEnter') }}</li>
            </ol>
          </TfoCard>

          <div>
            <h4 class="font-medium mb-1">
              {{ t('account.security.mfa.setup.scanTitle') }}
            </h4>
            <p class="text-sm opacity-70">
              {{ t('account.security.mfa.setup.scanDescription') }}
            </p>
          </div>

          <div class="flex justify-center">
            <div
              v-if="isLoadingMfa"
              class="flex flex-col items-center gap-2 py-4"
            >
              <n-spin size="large" />
              <p class="text-sm opacity-70">
                {{ t('account.security.mfa.setup.generatingQr') }}
              </p>
            </div>
            <img
              v-else-if="mfaQrCode"
              :src="mfaQrCode"
              :alt="t('account.security.mfa.setup.qrAlt')"
              style="max-width: 220px;"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <p class="text-xs opacity-70 flex items-center gap-1">
              <TfoIcon
                icon="information"
                :size="14"
              />
              {{ t('account.security.mfa.setup.manualLabel') }}
            </p>
            <TfoTextInput
              :value="mfaSecret"
              readonly
              size="large"
            >
              <template #suffix>
                <TfoButton
                  variant="ghost"
                  icon-only
                  @click="copyToClipboard(mfaSecret)"
                >
                  <TfoIcon icon="carbon:copy" />
                </TfoButton>
              </template>
            </TfoTextInput>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-medium flex items-center gap-1.5">
              <TfoIcon
                icon="carbon:password"
                :size="16"
              />
              {{ t('account.security.mfa.setup.verificationLabel') }}
            </label>
            <TfoTextInput
              v-model:value="mfaVerifyCode"
              :placeholder="t('account.security.mfa.setup.verificationPlaceholder')"
              maxlength="6"
              size="large"
              :status="mfaVerifyCode.length === 6 ? 'success' : undefined"
            />
            <p class="text-xs opacity-70 flex items-center gap-1">
              <TfoIcon
                icon="time"
                :size="14"
              />
              {{ t('account.security.mfa.setup.codesRefresh') }}
            </p>
          </div>

          <div class="flex justify-end gap-2">
            <TfoButton
              variant="secondary"
              @click="handleCancelMfaSetup"
            >
              {{ t('common.cancel') }}
            </TfoButton>
            <TfoButton
              variant="primary"
              :loading="isLoadingMfa"
              :disabled="mfaVerifyCode.length !== 6"
              @click="handleVerifyMfaSetup"
            >
              <template #icon-left>
                <TfoIcon icon="checkmark" />
              </template>
              {{ t('account.security.mfa.setup.verifyEnable') }}
            </TfoButton>
          </div>
        </div>

        <!-- Backup Codes -->
        <div
          v-else-if="showBackupCodes"
          class="mfa-setup-content"
        >
          <div>
            <h4 class="font-medium mb-1">
              {{ t('account.security.backupCodes.title') }}
            </h4>
            <p class="text-sm opacity-70">
              {{ t('account.security.backupCodes.description') }}
            </p>
          </div>

          <div class="grid grid--2">
            <div
              v-for="code in backupCodes"
              :key="code"
              class="font-mono text-center px-3 py-2 rounded border text-sm"
              style="background: var(--bg-tertiary); border-color: var(--border);"
            >
              {{ code }}
            </div>
          </div>

          <TfoButton
            variant="secondary"
            @click="copyBackupCodes"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:copy" />
            </template>
            {{ t('account.security.backupCodes.copyAll') }}
          </TfoButton>

          <TfoCard
            icon="carbon:warning-alt"
            class="text-sm"
            style="border-color: var(--tfo-warning, #f59e0b);"
          >
            {{ t('account.security.backupCodes.warning') }}
          </TfoCard>

          <TfoButton
            variant="primary"
            block
            @click="handleCloseBackupCodes"
          >
            {{ t('account.security.backupCodes.saved') }}
          </TfoButton>
        </div>
      </n-card>

      <!-- Recovery Email -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:email"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.security.recovery.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.security.recovery.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item setting-item--stacked colorful-item">
            <div class="setting-field-head">
              <div
                class="setting-icon-box"
                style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
              >
                <TfoIcon
                  icon="email"
                  :width="24"
                  :height="24"
                />
              </div>
              <div class="setting-info">
                <div class="setting-label">
                  {{ t('account.security.recovery.emailLabel') }}
                </div>
                <div class="setting-description">
                  {{ t('account.security.recovery.info') }}
                </div>
              </div>
            </div>
            <div class="recovery-input-row">
              <TfoTextInput
                v-model:value="recoveryEmail"
                :placeholder="t('account.security.recovery.emailPlaceholder')"
                size="large"
              />
              <TfoButton
                variant="primary"
                :loading="isUpdatingRecoveryEmail"
                :disabled="!recoveryEmail"
                @click="handleSaveRecoveryEmail"
              >
                {{ t('account.security.recovery.save') }}
              </TfoButton>
            </div>
          </div>
        </div>
      </n-card>

      <!-- Active Sessions -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)"
            >
              <TfoIcon
                icon="carbon:time"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.security.sessions.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.security.sessions.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:devices"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.security.sessions.subtitle') }}
              </div>
              <div class="setting-description">
                {{ t('account.security.sessions.info') }}
              </div>
            </div>
            <div class="setting-control">
              <router-link to="/platform/account/sessions">
                <TfoButton
                  variant="primary"
                >
                  <template #icon-left>
                    <TfoIcon icon="carbon:arrow-right" />
                  </template>
                  {{ t('account.security.sessions.view') }}
                </TfoButton>
              </router-link>
            </div>
          </div>
        </div>
      </n-card>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/account/security.scss"></style>
