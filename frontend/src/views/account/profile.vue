<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMessage, useDialog } from 'naive-ui';
import { useAuthStore } from '@/store';
import { profileApi } from '@/api/profile';
import { LOCALE_META, SORTED_LOCALES } from '@/platform/i18n';
import { TfoSelect, TfoTextInput, TfoButton } from "@/platform";
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { safeImageSrc } from '@/utils/url-safety';
import { getApiErrorMessage } from '@/utils/api-error';

const { t } = useI18n();
const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

// Edit mode
const isEditing = ref(false);
const isSaving = ref(false);
const isUploadingAvatar = ref(false);
const isDragging = ref(false);

// Form state
const firstName = ref('');
const lastName = ref('');
const username = ref('');
const email = ref('');
const timezone = ref('UTC');
const locale = ref('en');
const avatar = ref<string | null>(null);

// File input ref
const fileInputRef = ref<HTMLInputElement | null>(null);

// Timezone options
const timezoneOptions = [
  { label: 'UTC (Coordinated Universal Time)', value: 'UTC' },
  { label: 'Asia/Jakarta (WIB)', value: 'Asia/Jakarta' },
  { label: 'Asia/Singapore (SGT)', value: 'Asia/Singapore' },
  { label: 'America/New_York (EST)', value: 'America/New_York' },
  { label: 'America/Los_Angeles (PST)', value: 'America/Los_Angeles' },
  { label: 'Europe/London (GMT)', value: 'Europe/London' },
  { label: 'Europe/Berlin (CET)', value: 'Europe/Berlin' },
  { label: 'Asia/Tokyo (JST)', value: 'Asia/Tokyo' },
  { label: 'Australia/Sydney (AEDT)', value: 'Australia/Sydney' },
];

// Locale options — same canonical list as the header language selector
// (English / Arabic / Bahasa Indonesia only).
const localeOptions = SORTED_LOCALES.map((id) => ({
  label: LOCALE_META[id].label,
  value: id,
}));

// Load user data
onMounted(() => {
  loadUserData();
});

function loadUserData() {
  const user = authStore.currentUser;
  if (user) {
    firstName.value = user.firstName || '';
    lastName.value = user.lastName || '';
    username.value = user.username || '';
    email.value = user.email || '';
    avatar.value = safeImageSrc(user.avatar) ?? null;
  }
}

const displayName = computed(() => {
  return `${firstName.value} ${lastName.value}`.trim() || email.value;
});

const initials = computed(() => {
  const f = firstName.value.charAt(0).toUpperCase();
  const l = lastName.value.charAt(0).toUpperCase();
  return f + l || email.value.charAt(0).toUpperCase();
});

function handleEdit() {
  isEditing.value = true;
}

function handleCancel() {
  loadUserData();
  isEditing.value = false;
}

async function handleSave() {
  isSaving.value = true;

  try {
    await profileApi.updateProfile({
      firstName: firstName.value,
      lastName: lastName.value,
      timezone: timezone.value,
      locale: locale.value,
    });

    await authStore.refreshUser();
    message.success(t('account.profile.messages.profileUpdated'));
    isEditing.value = false;
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.profile.messages.profileUpdateFailed')));
  } finally {
    isSaving.value = false;
  }
}

async function handleSavePreferences() {
  isSaving.value = true;

  try {
    await profileApi.updateProfile({
      timezone: timezone.value,
      locale: locale.value,
    });

    await authStore.refreshUser();
    message.success(t('account.profile.messages.preferencesUpdated'));
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.profile.messages.preferencesUpdateFailed')));
  } finally {
    isSaving.value = false;
  }
}

function handleAvatarUpload() {
  fileInputRef.value?.click();
}

async function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) return;

  await processFile(file);

  // Reset file input
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
}

function handleDeleteAvatar() {
  dialog.warning({
    title: t('account.profile.avatar.deleteDialog.title'),
    content: t('account.profile.avatar.deleteDialog.content'),
    positiveText: t('account.profile.avatar.deleteDialog.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await profileApi.deleteAvatar();
        avatar.value = null;
        await authStore.refreshUser();
        message.success(t('account.profile.messages.avatarRemoved'));
      } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.profile.messages.avatarDeleteFailed')));
      }
    },
  });
}

function handleDrop(event: DragEvent) {
  isDragging.value = false;
  const file = event.dataTransfer?.files[0];
  if (file) {
    processFile(file);
  }
}

async function processFile(file: File) {
  // Validate file type
  if (!file.type.startsWith('image/')) {
    message.error(t('account.profile.messages.selectImage'));
    return;
  }

  // Validate file size (max 5MB)
  if (file.size > 5 * 1024 * 1024) {
    message.error(t('account.profile.messages.imageTooLarge'));
    return;
  }

  isUploadingAvatar.value = true;

  try {
    const response = await profileApi.uploadAvatar(file);
    avatar.value = safeImageSrc(response.avatarUrl) ?? null;
    await authStore.refreshUser();
    message.success(t('account.profile.messages.avatarUpdated'));
  } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.profile.messages.avatarUploadFailed')));
  } finally {
    isUploadingAvatar.value = false;
  }
}
</script>

<template>
  <div class="page account-profile-page">
    <!-- Hidden file input for avatar upload -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*"
      style="display: none;"
      @change="onFileSelected"
    />

    <TfoPageHeader
      :title="displayName"
      :subtitle="email"
      icon="user-avatar"
    >
      <template #actions>
        <div class="flex items-center gap-2 flex-wrap">
          <TfoBadge variant="success">
            <TfoIcon
              icon="carbon:checkmark-filled"
              :size="11"
            />
            {{ t('account.profile.verified') }}
          </TfoBadge>
          <TfoBadge
            v-for="role in authStore.userRoles"
            :key="role"
            variant="info"
          >
            <TfoIcon
              icon="user-role"
              :size="11"
            />
            {{ role }}
          </TfoBadge>
        </div>
      </template>
    </TfoPageHeader>

    <div class="settings-container">
      <!-- Personal Information -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="carbon:user-avatar"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.profile.personalInfo.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.profile.personalInfo.subtitle') }}
              </div>
            </div>
            <div class="header-actions">
              <TfoButton
                v-if="!isEditing"
                variant="ghost"
                size="sm"
                @click="handleEdit"
              >
                <template #icon-left>
                  <TfoIcon
                    icon="edit"
                    :size="16"
                  />
                </template>
                {{ t('account.profile.personalInfo.edit') }}
              </TfoButton>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item setting-item--stacked colorful-item">
            <div class="setting-field-head">
              <div
                class="setting-icon-box"
                style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
              >
                <TfoIcon
                  icon="user"
                  :width="24"
                  :height="24"
                />
              </div>
              <div class="setting-info">
                <div class="setting-label">
                  {{ t('account.profile.personalInfo.firstName') }}
                </div>
                <div class="setting-description">
                  {{ t('account.profile.personalInfo.firstNameDesc') }}
                </div>
              </div>
            </div>
            <TfoTextInput
              v-model:value="firstName"
              :placeholder="t('account.profile.personalInfo.firstNamePlaceholder')"
              :disabled="!isEditing"
              size="large"
              class="setting-control-full"
            />
          </div>

          <div class="setting-item setting-item--stacked colorful-item">
            <div class="setting-field-head">
              <div
                class="setting-icon-box"
                style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
              >
                <TfoIcon
                  icon="user"
                  :width="24"
                  :height="24"
                />
              </div>
              <div class="setting-info">
                <div class="setting-label">
                  {{ t('account.profile.personalInfo.lastName') }}
                </div>
                <div class="setting-description">
                  {{ t('account.profile.personalInfo.lastNameDesc') }}
                </div>
              </div>
            </div>
            <TfoTextInput
              v-model:value="lastName"
              :placeholder="t('account.profile.personalInfo.lastNamePlaceholder')"
              :disabled="!isEditing"
              size="large"
              class="setting-control-full"
            />
          </div>

          <div class="setting-item setting-item--stacked colorful-item">
            <div class="setting-field-head">
              <div
                class="setting-icon-box"
                style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
              >
                <TfoIcon
                  icon="email"
                  :width="24"
                  :height="24"
                />
              </div>
              <div class="setting-info">
                <div class="setting-label">
                  {{ t('account.profile.personalInfo.email') }}
                </div>
                <div class="setting-description">
                  {{ t('account.profile.personalInfo.emailDesc') }}
                </div>
              </div>
            </div>
            <TfoTextInput
              v-model:value="email"
              :placeholder="t('account.profile.personalInfo.emailPlaceholder')"
              disabled
              size="large"
              class="setting-control-full"
            >
              <template #suffix>
                <TfoBadge variant="info">
                  {{ t('account.profile.personalInfo.cannotChange') }}
                </TfoBadge>
              </template>
            </TfoTextInput>
          </div>

          <div
            v-if="isEditing"
            class="setting-item setting-item--actions"
          >
            <div class="setting-control">
              <TfoButton
                variant="ghost"
                @click="handleCancel"
              >
                {{ t('common.cancel') }}
              </TfoButton>
              <TfoButton
                variant="primary"
                :loading="isSaving"
                @click="handleSave"
              >
                <template #icon-left>
                  <TfoIcon icon="checkmark" />
                </template>
                {{ t('common.saveChanges') }}
              </TfoButton>
            </div>
          </div>
        </div>
      </n-card>

      <!-- Profile Picture -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
            >
              <TfoIcon
                icon="carbon:image"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.profile.avatar.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.profile.avatar.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="avatar-card-content">
          <!-- Avatar preview -->
          <n-spin :show="isUploadingAvatar">
            <div class="flex flex-col items-center gap-3">
              <n-avatar
                v-if="avatar"
                :src="avatar"
                :size="120"
                round
              />
              <n-avatar
                v-else
                :size="120"
                round
                style="background: var(--primary, #0d9488);"
              >
                {{ initials }}
              </n-avatar>
            </div>
          </n-spin>

          <!-- Drag & Drop Area -->
          <div
            class="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border-2 border-dashed cursor-pointer transition-colors"
            :class="isDragging ? 'opacity-70' : ''"
            style="border-color: var(--border);"
            @dragover.prevent="isDragging = true"
            @dragleave.prevent="isDragging = false"
            @drop.prevent="handleDrop"
            @click="handleAvatarUpload"
          >
            <TfoIcon
              icon="carbon:cloud-upload"
              :size="48"
            />
            <p class="font-medium">
              {{ t('account.profile.avatar.dropzoneTitle') }}
            </p>
            <p class="text-sm opacity-70">
              {{ t('account.profile.avatar.dropzoneSubtitle') }}
            </p>
            <div class="flex gap-1">
              <TfoBadge variant="default">
                JPG
              </TfoBadge>
              <TfoBadge variant="default">
                PNG
              </TfoBadge>
              <TfoBadge variant="default">
                GIF
              </TfoBadge>
              <TfoBadge variant="default">
                WEBP
              </TfoBadge>
            </div>
          </div>

          <div class="flex gap-2">
            <TfoButton
              variant="secondary"
              block
              :loading="isUploadingAvatar"
              @click="handleAvatarUpload"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:upload" />
              </template>
              {{ t('account.profile.avatar.upload') }}
            </TfoButton>
            <TfoButton
              v-if="avatar"
              variant="danger"
              @click="handleDeleteAvatar"
            >
              <template #icon-left>
                <TfoIcon icon="trash-can" />
              </template>
              {{ t('account.profile.avatar.remove') }}
            </TfoButton>
          </div>

          <p class="text-xs opacity-70 flex items-center gap-1">
            <TfoIcon
              icon="information"
              :size="14"
            />
            {{ t('account.profile.avatar.hint') }}
          </p>
        </div>
      </n-card>

      <!-- Account Information -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
            >
              <TfoIcon
                icon="carbon:enterprise"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.profile.accountInfo.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.profile.accountInfo.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:id"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.profile.accountInfo.accountId') }}
              </div>
              <div class="setting-description">
                {{ t('account.profile.accountInfo.accountIdDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <span class="font-mono text-sm">{{ authStore.currentUser?.id }}</span>
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="enterprise"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.profile.accountInfo.organization') }}
              </div>
              <div class="setting-description">
                {{ t('account.profile.accountInfo.organizationDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoBadge
                v-if="authStore.currentUser?.organizationId"
                variant="success"
              >
                {{ authStore.currentUser?.organizationId }}
              </TfoBadge>
              <span
                v-else
                class="text-sm opacity-50"
              >{{ t('account.profile.accountInfo.notAssigned') }}</span>
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="user-role"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.profile.accountInfo.roles') }}
              </div>
              <div class="setting-description">
                {{ t('account.profile.accountInfo.rolesDesc') }}
              </div>
            </div>
            <div class="setting-control flex-wrap justify-end">
              <TfoBadge
                v-for="role in authStore.userRoles"
                :key="role"
                variant="info"
              >
                {{ role }}
              </TfoBadge>
            </div>
          </div>
        </div>
      </n-card>

      <!-- Preferences -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:settings"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.profile.preferences.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.profile.preferences.subtitle') }}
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
                icon="time"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.profile.preferences.timezone') }}
              </div>
              <div class="setting-description">
                {{ t('account.profile.preferences.timezoneDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="timezone"
                :options="timezoneOptions"
                :placeholder="t('account.profile.preferences.timezonePlaceholder')"
                size="large"
                style="width: 280px;"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #2af598 0%, #009efd 100%)"
            >
              <TfoIcon
                icon="carbon:language"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.profile.preferences.language') }}
              </div>
              <div class="setting-description">
                {{ t('account.profile.preferences.languageDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="locale"
                :options="localeOptions"
                :placeholder="t('account.profile.preferences.languagePlaceholder')"
                size="large"
                style="width: 280px;"
              />
            </div>
          </div>

          <div class="setting-item setting-item--actions">
            <div class="setting-control">
              <TfoButton
                variant="primary"
                :loading="isSaving"
                @click="handleSavePreferences"
              >
                <template #icon-left>
                  <TfoIcon icon="save" />
                </template>
                {{ t('account.profile.preferences.save') }}
              </TfoButton>
            </div>
          </div>
        </div>
      </n-card>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/account/profile.scss"></style>
