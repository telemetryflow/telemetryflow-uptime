<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import {
  NButton,
  useMessage,
} from "naive-ui";
import type { FormInst } from "naive-ui";
import { usersApi } from "@/api/users";
import type { User } from "@/types";
import { TfoModal, TfoForm, TfoFormItem, TfoSwitch, TfoTextInput } from "@/platform";

const { t } = useI18n();

interface Props {
  show: boolean;
  user: User | null;
}

interface Emits {
  (e: "update:show", value: boolean): void;
  (e: "success"): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const isLoading = ref(false);

type EditFormTab = "profile" | "status";

const activeTab = ref<EditFormTab>("profile");

const formTabs = computed<{ key: EditFormTab; label: string; icon: string }[]>(() => [
  { key: "profile", label: t("iam.users.form.tabs.profile"), icon: "carbon:user" },
  { key: "status", label: t("iam.users.fields.status"), icon: "carbon:toggle" },
]);

const tabDescriptions = computed<Record<EditFormTab, string>>(() => ({
  profile: t("iam.users.form.tabDesc.editProfile"),
  status: t("iam.users.form.tabDesc.editPreferences"),
}));

const formData = ref({
  firstName: "",
  lastName: "",
  email: "",
  isActive: true,
});

const rules = {
  firstName: [
    {
      required: true,
      message: t("iam.users.validation.firstNameRequired"),
      trigger: "blur",
    },
  ],
  lastName: [
    {
      required: true,
      message: t("iam.users.validation.lastNameRequired"),
      trigger: "blur",
    },
  ],
  email: [
    {
      required: true,
      message: t("iam.users.validation.emailRequired"),
      trigger: "blur",
    },
    {
      type: "email" as const,
      message: t("iam.users.validation.emailInvalid"),
      trigger: "blur",
    },
  ],
};

function getAvatarGradient(email: string): string {
  const gradients = [
    "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
    "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
    "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)",
    "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
    "linear-gradient(135deg, #30cfd0 0%, #330867 100%)",
    "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
    "linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)",
  ];

  const hash = email
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return gradients[hash % gradients.length];
}

function getUserInitials(user: User): string {
  const f = user.firstName?.charAt(0) || "";
  const l = user.lastName?.charAt(0) || "";
  return (f + l).toUpperCase() || user.email.charAt(0).toUpperCase();
}

async function handleSubmit() {
  if (!props.user) return;

  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  isLoading.value = true;
  try {
    await usersApi.update(props.user.id, formData.value);
    message.success(t("iam.assignments.messages.userUpdated"));
    emit("success");
    handleClose();
  } catch (error) {
    console.error("Failed to update user:", error);
    message.error(t("iam.assignments.messages.updateFailed"));
  } finally {
    isLoading.value = false;
  }
}

function handleClose() {
  emit("update:show", false);
}

// Watch for modal open to populate form + reset to first tab
watch(
  () => props.show,
  (newVal) => {
    if (newVal && props.user) {
      activeTab.value = "profile";
      formData.value = {
        firstName: props.user.firstName || "",
        lastName: props.user.lastName || "",
        email: props.user.email,
        isActive: props.user.isActive,
      };
    }
  },
);
</script>

<template>
  <TfoModal
    :show="show"
    :title="t('iam.assignments.editModal.title')"
    :style="{ maxWidth: '860px', width: '95vw' }"
    @update:show="handleClose"
  >
    <div
      v-if="user"
      class="user-edit-content"
    >
      <!-- User Header -->
      <div class="user-header">
        <div
          class="user-avatar-large"
          :style="{ background: getAvatarGradient(user.email) }"
        >
          {{ getUserInitials(user) }}
        </div>
        <div class="user-info">
          <h3 class="user-name">
            {{ t("iam.assignments.editModal.heading") }}
          </h3>
          <p class="user-id">
            {{ t("iam.users.fields.userId") }}: <code>{{ user.id }}</code>
          </p>
        </div>
      </div>

      <!-- Edit Form -->
      <TfoForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <TfoVerticalTabs
          v-model="activeTab"
          :tabs="formTabs"
          :descriptions="tabDescriptions"
          boxed
        >
          <!-- Profile Tab -->
          <template #profile>
            <TfoFormItem
              :label="t('iam.users.fields.firstName')"
              path="firstName"
            >
              <TfoTextInput
                v-model:value="formData.firstName"
                :placeholder="t('iam.users.form.profile.firstNamePlaceholder')"
              />
            </TfoFormItem>

            <TfoFormItem
              :label="t('iam.users.fields.lastName')"
              path="lastName"
            >
              <TfoTextInput
                v-model:value="formData.lastName"
                :placeholder="t('iam.users.form.profile.lastNamePlaceholder')"
              />
            </TfoFormItem>

            <TfoFormItem
              :label="t('iam.users.fields.email')"
              path="email"
            >
              <TfoTextInput
                v-model:value="formData.email"
                :placeholder="t('iam.users.form.profile.emailPlaceholder')"
              >
                <template #prefix>
                  <TfoIcon icon="email" />
                </template>
              </TfoTextInput>
            </TfoFormItem>
          </template>

          <!-- Status Tab -->
          <template #status>
            <TfoFormItem :label="t('iam.users.fields.status')">
              <div class="status-toggle-row">
                <TfoSwitch v-model:value="formData.isActive" />
                <span class="status-toggle-label">
                  {{ formData.isActive ? t("iam.users.status.active") : t("iam.users.status.inactive") }}
                </span>
              </div>
            </TfoFormItem>
          </template>
        </TfoVerticalTabs>
      </TfoForm>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <n-button @click="handleClose">
          {{ t("common.cancel") }}
        </n-button>
        <n-button
          type="primary"
          :loading="isLoading"
          @click="handleSubmit"
        >
          <template #icon>
            <TfoIcon icon="save" />
          </template>
          {{ t("common.saveChanges") }}
        </n-button>
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/assignments/components/UserEditModal.scss"></style>
