<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { Role } from "@/types";

const { t } = useI18n();

const props = defineProps<{
  roles: Role[];
  userRoles: Role[];
  loading: boolean;
}>();

const emit = defineEmits<{
  assign: [roleId: string];
  revoke: [roleId: string];
}>();

const availableRoles = computed(() =>
  props.roles.filter((r) => !props.userRoles.some((ur) => ur.id === r.id)),
);
</script>

<template>
  <div>
    <n-spin
      :show="loading"
      size="small"
    >
      <!-- Assigned Roles -->
      <div class="edit-roles-section">
        <div class="edit-roles-section-header">
          <TfoIcon
            icon="checkmark-filled"
            style="color: #22c55e;"
          />
          <span>{{ t("iam.assignments.roleModal.assignedRoles") }}</span>
          <n-tag
            :bordered="false"
            size="small"
            type="success"
            round
          >
            {{ userRoles.length }}
          </n-tag>
        </div>
        <div
          v-if="userRoles.length > 0"
          class="edit-roles-list"
        >
          <div
            v-for="role in userRoles"
            :key="role.id"
            class="edit-role-card assigned"
          >
            <div
              class="edit-role-icon"
              :style="{
                background: role.isSystem
                  ? 'linear-gradient(135deg, #22c55e, #10b981)'
                  : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              }"
            >
              <TfoIcon :icon="role.isSystem ? 'locked' : 'user-role'" />
            </div>
            <div class="edit-role-info">
              <div class="edit-role-name">
                {{ role.name }}
                <n-tag
                  v-if="role.isSystem"
                  size="small"
                  type="info"
                  :bordered="false"
                >
                  {{ t("iam.roles.systemTag") }}
                </n-tag>
              </div>
              <div
                v-if="role.description"
                class="edit-role-desc"
              >
                {{ role.description }}
              </div>
            </div>
            <n-button
              size="small"
              type="error"
              ghost
              @click="emit('revoke', role.id)"
            >
              <template #icon>
                <TfoIcon icon="subtract" />
              </template>
              {{ t("iam.assignments.actions.revoke") }}
            </n-button>
          </div>
        </div>
        <div
          v-else
          class="edit-roles-empty"
        >
          {{ t("iam.users.form.roles.noneAssigned") }}
        </div>
      </div>

      <!-- Available Roles -->
      <div
        class="edit-roles-section"
        style="margin-top: 16px;"
      >
        <div class="edit-roles-section-header">
          <TfoIcon
            icon="add-filled"
            style="color: #3b82f6;"
          />
          <span>{{ t("iam.assignments.roleModal.availableRoles") }}</span>
          <n-tag
            :bordered="false"
            size="small"
            type="info"
            round
          >
            {{ availableRoles.length }}
          </n-tag>
        </div>
        <div class="edit-roles-list">
          <div
            v-for="role in availableRoles"
            :key="role.id"
            class="edit-role-card available"
          >
            <div
              class="edit-role-icon"
              style="background: linear-gradient(135deg, #94a3b8, #64748b);"
            >
              <TfoIcon icon="locked" />
            </div>
            <div class="edit-role-info">
              <div class="edit-role-name">
                {{ role.name }}
                <n-tag
                  v-if="role.isSystem"
                  size="small"
                  type="info"
                  :bordered="false"
                >
                  {{ t("iam.roles.systemTag") }}
                </n-tag>
              </div>
              <div
                v-if="role.description"
                class="edit-role-desc"
              >
                {{ role.description }}
              </div>
            </div>
            <n-button
              size="small"
              type="primary"
              @click="emit('assign', role.id)"
            >
              <template #icon>
                <TfoIcon icon="add" />
              </template>
              {{ t("iam.assignments.actions.assign") }}
            </n-button>
          </div>
        </div>
      </div>
    </n-spin>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
