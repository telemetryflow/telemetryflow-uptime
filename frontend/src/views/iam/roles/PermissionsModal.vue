<script setup lang="ts">
import { ref, computed } from "vue";
import { useMessage } from "naive-ui";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { Role, Permission } from "@/types";
import { TfoModal } from "@/platform";

interface Props {
  show: boolean;
  role: Role | null;
  permissions: Permission[];
  allPermissions: Permission[];
  isLoading: boolean;
  roleUsers: number;
  canEdit: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  "update:show": [value: boolean];
  "assign-permission": [permissionId: string];
  "remove-permission": [permissionId: string];
}>();

const message = useMessage();
const { t } = useI18n();

// Role tier mapping
const roleTierMap: Record<
  string,
  { tier: number; color: string; icon: string }
> = {
  super_admin: { tier: 1, color: "#f59e0b", icon: "star-filled" },
  admin: { tier: 2, color: "#8b5cf6", icon: "user-admin" },
  administrator: { tier: 2, color: "#8b5cf6", icon: "user-admin" },
  developer: { tier: 3, color: "#3b82f6", icon: "code" },
  viewer: { tier: 4, color: "#10b981", icon: "magnify" },
  demo: { tier: 5, color: "#6b7280", icon: "demo" },
};

function getRoleTier(roleName: string) {
  const name = roleName.toLowerCase().replace(/[^a-z]/g, "_");
  return (
    roleTierMap[name] || { tier: 0, color: "#64748b", icon: "user-role" }
  );
}

function getActionType(
  action: string,
): "success" | "warning" | "error" | "info" | "default" {
  if (action === "create") return "success";
  if (action === "read") return "info";
  if (action === "update") return "warning";
  if (action === "delete") return "error";
  return "default";
}

function isPermissionAssigned(permissionId: string) {
  // Match by ID first, fallback to name match
  const target = props.allPermissions.find((p) => p.id === permissionId);
  return props.permissions.some(
    (p) => p.id === permissionId || (target && p.name === target.name),
  );
}

function handlePermissionChange(checked: boolean, permissionId: string) {
  if (checked) {
    emit("assign-permission", permissionId);
  } else {
    emit("remove-permission", permissionId);
  }
}

const RESOURCE_ORDER: Record<string, number> = {
  platform: 0,
  users: 1,
  roles: 2,
  permissions: 3,
  organizations: 4,
  workspaces: 5,
  tenants: 6,
  groups: 7,
  regions: 8,
  "data-masking": 9,
  audit: 10,
  telemetry: 11,
  dashboard: 12,
  "monitoring:agent": 13,
  "monitoring:vm": 14,
  "monitoring:kubernetes": 15,
  "monitoring:uptime": 16,
  "monitoring:status-page": 17,
  "monitoring:service-map": 18,
  "monitoring:network-map": 19,
  alert: 20,
  reports: 21,
  notifications: 22,
  "api-keys": 23,
  retention: 24,
  subscription: 25,
  "ai-assistant": 26,
  llm: 27,
  // aliases
  alerts: 20,
  organization: 4,
  workspace: 5,
  tenant: 6,
  region: 8,
  other: 99,
};

const permissionsByResource = computed(() => {
  const groups: Record<string, Permission[]> = {};
  props.allPermissions.forEach((p) => {
    const resource = p.resource || "other";
    if (!groups[resource]) groups[resource] = [];
    groups[resource].push(p);
  });
  return groups;
});

const sortedResources = computed(() => {
  return Object.keys(permissionsByResource.value).sort((a, b) => {
    const orderA = RESOURCE_ORDER[a] ?? 500;
    const orderB = RESOURCE_ORDER[b] ?? 500;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b);
  });
});

const showModal = computed({
  get: () => props.show,
  set: (value) => emit("update:show", value),
});
</script>

<template>
  <TfoModal
    v-model:show="showModal"
    :title="`Permissions: ${role?.name || ''}`"
    style="width: 800px; max-height: 80vh"
    :mask-closable="true"
    class="permissions-modal"
  >
    <n-spin :show="isLoading">
      <div
        v-if="role"
        class="permissions-modal-content"
      >
        <!-- Role Info -->
        <div class="permissions-role-info-header">
          <div class="permissions-selected-role-info">
            <div
              class="permissions-selected-role-icon"
              :style="{ backgroundColor: getRoleTier(role.name).color }"
            >
              <TfoIcon :icon="getRoleTier(role.name).icon" />
            </div>
            <div>
              <div class="permissions-selected-role-name">
                {{ role.name }}
              </div>
              <div class="permissions-selected-role-meta">
                {{ permissions.length }} permissions · {{ roleUsers }} users
              </div>
            </div>
          </div>
        </div>

        <!-- Role Info Alert for System Roles -->
        <n-alert
          v-if="role.isSystem"
          type="info"
          :show-icon="true"
          class="permissions-system-role-alert"
        >
          This is a system role. Its permissions cannot be modified.
        </n-alert>

        <!-- Permissions Groups -->
        <div class="permissions-modal-scroll">
          <div
            v-for="resource in sortedResources"
            :key="resource"
            class="permissions-modal-group"
          >
            <div class="permissions-modal-group-header">
              <TfoIcon icon="folder" />
              <span class="permissions-modal-group-name">{{ resource }}</span>
              <n-tag
                size="small"
                :bordered="false"
                :type="
                  permissionsByResource[resource].filter((p) =>
                    isPermissionAssigned(p.id),
                  ).length === permissionsByResource[resource].length
                    ? 'success'
                    : 'info'
                "
                style="font-weight: 600"
              >
                {{
                  permissionsByResource[resource].filter((p) =>
                    isPermissionAssigned(p.id),
                  ).length
                }}/{{ permissionsByResource[resource].length }}
              </n-tag>
            </div>
            <div class="permissions-modal-group-permissions">
              <div
                v-for="permission in permissionsByResource[resource]"
                :key="permission.id"
                class="permissions-modal-permission-item"
                :class="{ assigned: isPermissionAssigned(permission.id) }"
              >
                <n-checkbox
                  :checked="isPermissionAssigned(permission.id)"
                  :disabled="!canEdit || role.isSystem"
                  @update:checked="
                    (checked: boolean) =>
                      handlePermissionChange(checked, permission.id)
                  "
                >
                  <div class="permissions-modal-permission-label">
                    <span class="permissions-modal-permission-name">{{
                      permission.name
                    }}</span>
                    <n-tag
                      :type="getActionType(permission.action)"
                      size="small"
                    >
                      {{ permission.action }}
                    </n-tag>
                  </div>
                </n-checkbox>
                <div
                  v-if="permission.description"
                  class="permissions-modal-permission-description"
                >
                  {{ permission.description }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </n-spin>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/roles/PermissionsModal.scss"></style>
