<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NModal, NSpin, NTag, NButton, useMessage, useDialog } from "naive-ui";
import { usersApi } from "@/api/users";
import { useAuthStore } from "@/store";
import type { User, Role } from "@/types";
import { TfoModal } from "@/platform";

const { t } = useI18n();

interface Props {
  show: boolean;
  user: User | null;
  allRoles: Role[];
}

interface Emits {
  (e: "update:show", value: boolean): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const userRoles = ref<Role[]>([]);
const isLoadingRoles = ref(false);

const canAssign = computed(() => authStore.hasPermission("users:write"));

const availableRoles = computed(() => {
  const assignedIds = new Set(userRoles.value.map((r) => r.id));
  return props.allRoles.filter((r) => !assignedIds.has(r.id));
});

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

function getRoleIcon(role: Role): string {
  if (role.isSystem) return "locked";
  return "user-role";
}

function getRoleGradient(roleName: string): string {
  const gradients: Record<string, string> = {
    Admin: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
    Editor: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    Viewer: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
    Developer: "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)",
  };

  return (
    gradients[roleName] || "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)"
  );
}

async function loadUserRoles() {
  if (!props.user) return;

  isLoadingRoles.value = true;
  try {
    const response = await usersApi.getRoles(props.user.id);
    userRoles.value = response.data || [];
  } catch (error) {
    console.error("Failed to load user roles:", error);
    message.error(t("iam.assignments.messages.loadRolesFailed"));
  } finally {
    isLoadingRoles.value = false;
  }
}

async function assignRole(roleId: string) {
  if (!props.user) return;

  try {
    await usersApi.assignRole(props.user.id, roleId);
    message.success(t("iam.assignments.messages.roleAssigned"));
    await loadUserRoles();
  } catch (error) {
    console.error("Failed to assign role:", error);
    message.error(t("iam.assignments.messages.assignFailed"));
  }
}

async function revokeRole(roleId: string) {
  if (!props.user) return;

  const role = userRoles.value.find((r) => r.id === roleId);

  dialog.warning({
    title: t("iam.assignments.roleModal.revokeTitle"),
    content:
      t("iam.assignments.roleModal.revokeConfirm", { role: role?.name ?? "" }) +
      (role?.isSystem ? t("iam.assignments.roleModal.revokeSystemSuffix") : ""),
    positiveText: t("iam.assignments.actions.revoke"),
    negativeText: t("common.cancel"),
    onPositiveClick: async () => {
      try {
        await usersApi.revokeRole(props.user!.id, roleId);
        message.success(t("iam.assignments.messages.roleRevoked"));
        await loadUserRoles();
      } catch (error) {
        console.error("Failed to revoke role:", error);
        message.error(t("iam.assignments.messages.revokeFailed"));
      }
    },
  });
}

function handleClose() {
  emit("update:show", false);
}

// Watch for modal open to load roles
watch(
  () => props.show,
  (newVal) => {
    if (newVal && props.user) {
      loadUserRoles();
    }
  },
);
</script>

<template>
  <TfoModal
    :show="show"
    :title="t('iam.assignments.roleModal.title', { email: user?.email || '' })"
    style="width: 700px; max-width: 90vw"
    :segmented="{ content: 'soft' }"
    @update:show="handleClose"
  >
    <n-spin :show="isLoadingRoles">
      <div
        v-if="user"
        class="role-modal-content"
      >
        <!-- User Info Header -->
        <div class="modal-user-header">
          <div
            class="user-avatar-large"
            :style="{ background: getAvatarGradient(user.email) }"
          >
            {{ getUserInitials(user) }}
          </div>
          <div class="user-details">
            <div class="user-name">
              {{ user.firstName }} {{ user.lastName }}
            </div>
            <div class="user-email">
              {{ user.email }}
            </div>
            <n-tag
              :type="user.isActive ? 'success' : 'default'"
              size="small"
              :bordered="false"
              round
              style="margin-top: 4px"
            >
              {{ user.isActive ? t("iam.users.status.active") : t("iam.users.status.inactive") }}
            </n-tag>
          </div>
        </div>

        <!-- Assigned Roles Section -->
        <div class="roles-section">
          <div class="section-header-modal">
            <div
              class="section-icon-wrapper"
              style="
                background: linear-gradient(135deg, #10b981 0%, #059669 100%);
              "
            >
              <TfoIcon
                icon="checkmark-filled"
                :width="16"
                :height="16"
              />
            </div>
            <span class="section-title">{{ t("iam.assignments.roleModal.assignedRoles") }}</span>
            <n-tag
              size="small"
              :bordered="false"
              type="success"
              round
            >
              {{ userRoles.length }}
            </n-tag>
          </div>

          <div
            v-if="userRoles.length > 0"
            class="roles-list"
          >
            <div
              v-for="role in userRoles"
              :key="role.id"
              class="role-card assigned"
            >
              <div
                class="role-icon-box"
                :style="{ background: getRoleGradient(role.name) }"
              >
                <TfoIcon
                  :icon="getRoleIcon(role)"
                  :width="20"
                  :height="20"
                />
              </div>
              <div class="role-info">
                <div class="role-header">
                  <div class="role-name">
                    {{ role.name }}
                  </div>
                  <n-tag
                    v-if="role.isSystem"
                    size="tiny"
                    type="info"
                    :bordered="false"
                  >
                    {{ t("iam.roles.systemTag") }}
                  </n-tag>
                </div>
                <div class="role-description">
                  {{ role.description || t("iam.roles.noDescription") }}
                </div>
              </div>
              <div class="role-actions">
                <n-button
                  v-if="canAssign"
                  size="small"
                  type="error"
                  ghost
                  @click="revokeRole(role.id)"
                >
                  <template #icon>
                    <TfoIcon icon="subtract" />
                  </template>
                  {{ t("iam.assignments.actions.revoke") }}
                </n-button>
              </div>
            </div>
          </div>

          <div
            v-else
            class="empty-roles"
          >
            <div
              class="empty-icon-wrapper"
              style="background: rgba(239, 68, 68, 0.1)"
            >
              <TfoIcon
                icon="warning"
                class="empty-icon"
                style="color: #ef4444"
              />
            </div>
            <p class="empty-text">
              {{ t("iam.assignments.roleModal.noRolesAssigned") }}
            </p>
            <p class="empty-hint">
              {{ t("iam.assignments.roleModal.assignHint") }}
            </p>
          </div>
        </div>

        <!-- Available Roles Section -->
        <div
          v-if="canAssign"
          class="roles-section"
        >
          <div class="section-header-modal">
            <div
              class="section-icon-wrapper"
              style="
                background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
              "
            >
              <TfoIcon
                icon="add-filled"
                :width="16"
                :height="16"
              />
            </div>
            <span class="section-title">{{ t("iam.assignments.roleModal.availableRoles") }}</span>
            <n-tag
              size="small"
              :bordered="false"
              type="info"
              round
            >
              {{ availableRoles.length }}
            </n-tag>
          </div>

          <div
            v-if="availableRoles.length > 0"
            class="roles-list"
          >
            <div
              v-for="role in availableRoles"
              :key="role.id"
              class="role-card available"
            >
              <div
                class="role-icon-box"
                :style="{ background: getRoleGradient(role.name) }"
              >
                <TfoIcon
                  :icon="getRoleIcon(role)"
                  :width="20"
                  :height="20"
                />
              </div>
              <div class="role-info">
                <div class="role-header">
                  <div class="role-name">
                    {{ role.name }}
                  </div>
                  <n-tag
                    v-if="role.isSystem"
                    size="tiny"
                    type="info"
                    :bordered="false"
                  >
                    {{ t("iam.roles.systemTag") }}
                  </n-tag>
                </div>
                <div class="role-description">
                  {{ role.description || t("iam.roles.noDescription") }}
                </div>
              </div>
              <n-button
                size="small"
                type="primary"
                @click="assignRole(role.id)"
              >
                <template #icon>
                  <TfoIcon icon="add" />
                </template>
                {{ t("iam.assignments.actions.assign") }}
              </n-button>
            </div>
          </div>

          <div
            v-else
            class="empty-roles"
          >
            <div
              class="empty-icon-wrapper"
              style="background: rgba(16, 185, 129, 0.1)"
            >
              <TfoIcon
                icon="checkmark-filled"
                class="empty-icon"
                style="color: #10b981"
              />
            </div>
            <p class="empty-text">
              {{ t("iam.assignments.roleModal.allAssigned") }}
            </p>
            <p class="empty-hint">
              {{ t("iam.assignments.roleModal.allAssignedHint") }}
            </p>
          </div>
        </div>
      </div>
    </n-spin>

    <template #footer>
      <div class="tfo-modal-footer">
        <n-button @click="handleClose">
          {{ t("iam.assignments.actions.close") }}
        </n-button>
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/assignments/components/RoleManagementModal.scss"></style>
