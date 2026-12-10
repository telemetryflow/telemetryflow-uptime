<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  NDescriptions,
  NDescriptionsItem,
  NTag,
} from "naive-ui";
import type { User } from "@/types";
import { formatDateTime } from "@/utils/format";
import { TfoModal, TfoButton } from "@/platform";

const { t } = useI18n();

interface Props {
  show: boolean;
  user: User | null;
}

interface Emits {
  (e: "update:show", value: boolean): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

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

function formatDate(dateString: string | undefined): string {
  if (!dateString) return "—";
  return formatDateTime(dateString);
}

function handleClose() {
  emit("update:show", false);
}
</script>

<template>
  <TfoModal
    :show="show"
    :title="t('iam.assignments.detailModal.title')"
    style="width: 600px; max-width: 90vw"
    :segmented="{ content: 'soft' }"
    @update:show="handleClose"
  >
    <div
      v-if="user"
      class="user-details-content"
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
            {{ user.firstName }} {{ user.lastName }}
          </h3>
          <p class="user-email">
            {{ user.email }}
          </p>
          <n-tag
            :type="user.isActive ? 'success' : 'default'"
            size="small"
            :bordered="false"
            round
          >
            {{ user.isActive ? t("iam.users.status.active") : t("iam.users.status.inactive") }}
          </n-tag>
        </div>
      </div>

      <!-- User Details -->
      <n-descriptions
        bordered
        :column="1"
        label-placement="left"
        label-style="width: 150px; font-weight: 600"
      >
        <n-descriptions-item :label="t('iam.users.fields.userId')">
          <code
            style="
              font-size: 12px;
              background: rgba(128, 128, 128, 0.1);
              padding: 2px 6px;
              border-radius: 4px;
            "
          >
            {{ user.id }}
          </code>
        </n-descriptions-item>
        <n-descriptions-item :label="t('iam.users.fields.firstName')">
          {{ user.firstName || "—" }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('iam.users.fields.lastName')">
          {{ user.lastName || "—" }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('iam.users.fields.email')">
          {{ user.email }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('iam.users.fields.status')">
          <n-tag
            :type="user.isActive ? 'success' : 'default'"
            size="small"
            :bordered="false"
          >
            {{ user.isActive ? t("iam.users.status.active") : t("iam.users.status.inactive") }}
          </n-tag>
        </n-descriptions-item>
        <n-descriptions-item :label="t('iam.users.fields.createdAt')">
          {{ formatDate(user.createdAt) }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('iam.users.fields.updatedAt')">
          {{ formatDate(user.updatedAt) }}
        </n-descriptions-item>
      </n-descriptions>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <TfoButton variant="ghost" @click="handleClose">
          {{ t("iam.assignments.actions.close") }}
        </TfoButton>
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/assignments/components/UserDetailsModal.scss"></style>
