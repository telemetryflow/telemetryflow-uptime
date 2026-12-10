<script setup lang="ts">
/**
 * Organization Management — TFO-standard page: PageHeader → Stat panel row →
 * TfoFilterSection → TfoChartPanel (Members by Role, bar) → tabbed datatables
 * (Members / API Keys / Settings) on the n-tabs-rail segment. Populated in mock
 * mode (config.useMock) so the members + API-key tables are never empty.
 */
import { ref, computed, h, onMounted } from "vue";
import type { DataTableColumn, SelectOption } from "naive-ui";
import { NTabs, NTabPane } from "naive-ui";
import { useI18n } from "vue-i18n";
import { config } from "@/config";
import { iamClient } from "@/api/iam";
import { getApiErrorMessage } from "@/utils/api-error";
import { useAuthStore } from "@/platform/stores/auth";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader,
  TfoStatCard,
  TfoSectionCard,
  TfoFilterSection,
  TfoSelect,
  TfoTextInput,
  TfoDataTable,
  TfoButton,
  TfoBadge,
  TfoModal,
  TfoChartPanel,
  TfoIcon,
  timeCell,
  createActionColumn,
} from "@/platform";

interface OrgMember {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  isOrganizationCreator: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
}
interface ApiKey {
  id: string;
  name: string;
  keyHint: string;
  keyType: string;
  isActive: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}
interface Organization {
  id: string;
  name: string;
  creatorUserId: string;
}

const { t } = useI18n();
const authStore = useAuthStore();

const org = ref<Organization | null>(null);
const members = ref<OrgMember[]>([]);
const apiKeys = ref<ApiKey[]>([]);
const isLoading = ref(false);
const error = ref<string | null>(null);
const activeTab = ref<"members" | "settings" | "api-keys">("members");

const editingSettings = ref(false);
const orgNameEdit = ref("");
const savingSettings = ref(false);

const showInvite = ref(false);
const inviteEmail = ref("");
const inviteRole = ref("developer");
const inviting = ref(false);
const inviteError = ref<string | null>(null);

const rotatingKeyId = ref<string | null>(null);
const newKeySecret = ref<string | null>(null);

// ── Filters (TFO Filter Section) ─────────────────────────────────────────────
const roleFilter = ref<string[]>([]);
const statusFilter = ref<string[]>([]);
const search = ref("");

const isCreator = computed(() => org.value?.creatorUserId === authStore.user?.id);
const isAdmin = computed(
  () => authStore.hasRole("administrator") || authStore.hasRole("super_administrator"),
);

const ROLE_OPTIONS = computed<SelectOption[]>(() => [
  { label: t("auth.org.roleAdministrator"), value: "administrator" },
  { label: t("auth.org.roleDeveloper"), value: "developer" },
  { label: t("auth.org.roleViewer"), value: "viewer" },
  { label: t("auth.org.roleDemo"), value: "demo" },
]);
const ROLE_FILTER_OPTIONS = computed<SelectOption[]>(() => [
  { label: t("auth.org.roleSuperAdministrator"), value: "super_administrator" },
  ...ROLE_OPTIONS.value,
]);
const STATUS_OPTIONS = computed<SelectOption[]>(() => [
  { label: t("auth.org.statusActive"), value: "active" },
  { label: t("auth.org.statusInactive"), value: "inactive" },
]);

const ROLE_COLORS: Record<string, string> = {
  super_administrator: "#f59e0b",
  administrator: "#8b5cf6",
  developer: "#3b82f6",
  viewer: "#10b981",
  demo: "#6b7280",
};
const ROLE_BADGE: Record<string, "warning" | "info" | "success" | "default" | "error"> = {
  super_administrator: "warning",
  administrator: "info",
  developer: "info",
  viewer: "success",
  demo: "default",
};

function getRoleLabel(role: string): string {
  const found = [...ROLE_FILTER_OPTIONS.value].find((r) => r.value === role);
  return (found?.label as string)?.split(" (")[0] ?? role;
}

// ── Mock data (mock mode — mirrors the seeded 5-tier users) ───────────────────
function buildMockOrg(): Organization {
  return {
    id: "org-tdid-0001",
    name: "Telemetri Data Indonesia",
    creatorUserId: authStore.user?.id ?? "user-superadmin",
  };
}
function buildMockMembers(): OrgMember[] {
  const now = Date.now();
  const hr = 3_600_000;
  const m = (
    id: string, first: string, last: string, email: string, role: string,
    creator: boolean, active: boolean, loginHrsAgo: number | null,
  ): OrgMember => ({
    id, username: email.split("@")[0], email, firstName: first, lastName: last, role,
    isOrganizationCreator: creator, isActive: active,
    lastLoginAt: loginHrsAgo == null ? null : new Date(now - loginHrsAgo * hr).toISOString(),
  });
  return [
    m("user-superadmin", "Super", "Administrator", "superadmin.telemetryflow@telemetryflow.id", "super_administrator", true, true, 1),
    m("user-admin", "Org", "Administrator", "administrator.telemetryflow@telemetryflow.id", "administrator", false, true, 3),
    m("user-dev1", "Dewi", "Pratama", "developer.telemetryflow@telemetryflow.id", "developer", false, true, 6),
    m("user-dev2", "Arief", "Santoso", "arief.santoso@telemetryflow.id", "developer", false, true, 20),
    m("user-analyst", "Rina", "Wijaya", "rina.wijaya@telemetryflow.id", "developer", false, true, 2),
    m("user-view1", "Budi", "Hartono", "viewer.telemetryflow@telemetryflow.id", "viewer", false, true, 30),
    m("user-view2", "Sari", "Lestari", "sari.lestari@telemetryflow.id", "viewer", false, false, 24 * 14),
    m("user-demo", "Demo", "User", "demo.telemetryflow@telemetryflow.id", "demo", false, true, null),
  ];
}
function buildMockApiKeys(): ApiKey[] {
  const now = Date.now();
  const d = 86_400_000;
  const k = (
    id: string, name: string, keyType: string, hint: string, active: boolean,
    createdDaysAgo: number, usedHrsAgo: number | null,
  ): ApiKey => ({
    id, name, keyType, keyHint: hint, isActive: active,
    createdAt: new Date(now - createdDaysAgo * d).toISOString(),
    lastUsedAt: usedHrsAgo == null ? null : new Date(now - usedHrsAgo * 3_600_000).toISOString(),
  });
  return [
    k("key-prod", "Production Ingest", "ingest", "tfo_live_8f3a", true, 92, 1),
    k("key-staging", "Staging Ingest", "ingest", "tfo_test_12bd", true, 61, 26),
    k("key-ci", "CI Pipeline", "automation", "tfo_ci_49ac", true, 30, 5),
    k("key-readonly", "Legacy Read-only", "read", "tfo_ro_7e01", false, 184, 24 * 30),
  ];
}

async function loadOrganization() {
  isLoading.value = true;
  error.value = null;
  if (config.useMock) {
    // Small delay so the skeleton flashes like the live path.
    await new Promise((r) => setTimeout(r, 200));
    org.value = buildMockOrg();
    members.value = buildMockMembers();
    apiKeys.value = buildMockApiKeys();
    orgNameEdit.value = org.value.name;
    isLoading.value = false;
    return;
  }
  if (!authStore.organizationId) {
    isLoading.value = false;
    return;
  }
  try {
    const [orgData, membersData, keysData] = await Promise.all([
      iamClient.get<Organization>(`/organizations/${authStore.organizationId}`),
      iamClient.get<OrgMember[]>(`/organizations/${authStore.organizationId}/members`),
      iamClient.get<ApiKey[]>(`/organizations/${authStore.organizationId}/api-keys`),
    ]);
    org.value = orgData;
    members.value = membersData;
    apiKeys.value = keysData;
    orgNameEdit.value = orgData.name;
  } catch (err: unknown) {
    error.value = getApiErrorMessage(err, t("auth.org.loadFailed"));
  } finally {
    isLoading.value = false;
  }
}

// ── Derived: filtered members + stat cards + role chart ───────────────────────
const filteredMembers = computed<OrgMember[]>(() => {
  const q = search.value.trim().toLowerCase();
  return members.value.filter((mb) => {
    const statusKey = mb.isActive ? "active" : "inactive";
    if (roleFilter.value.length && !roleFilter.value.includes(mb.role)) return false;
    if (statusFilter.value.length && !statusFilter.value.includes(statusKey)) return false;
    if (q) {
      const hay = `${mb.firstName} ${mb.lastName} ${mb.email} ${mb.role}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

const statCards = computed(() => [
  {
    label: t("auth.org.statTotalMembers"),
    value: members.value.length,
    icon: "carbon:group",
    valueColor: "#3b82f6",
  },
  {
    label: t("auth.org.statAdmins"),
    value: members.value.filter((m) => m.role === "administrator" || m.role === "super_administrator").length,
    icon: "carbon:user-admin",
    valueColor: "#8b5cf6",
  },
  {
    label: t("auth.org.statActiveMembers"),
    value: members.value.filter((m) => m.isActive).length,
    icon: "carbon:user-online",
    valueColor: "#22c55e",
  },
  {
    label: t("auth.org.statApiKeys"),
    value: apiKeys.value.filter((k) => k.isActive).length,
    icon: "carbon:api-key",
    valueColor: "#f59e0b",
  },
]);

const ROLE_ORDER = ["super_administrator", "administrator", "developer", "viewer", "demo"];
const roleChartOption = computed<EChartsOption>(() => {
  const present = ROLE_ORDER.filter((r) => members.value.some((m) => m.role === r));
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: { type: "category", data: present.map((r) => getRoleLabel(r)), axisLabel: { fontSize: 10 } },
    yAxis: { type: "value" },
    series: [
      {
        name: t("auth.org.chartTitle"),
        type: "bar",
        data: present.map((r) => ({
          value: members.value.filter((m) => m.role === r).length,
          itemStyle: { color: ROLE_COLORS[r] },
        })),
      },
    ],
  };
});

// ── Datatable columns ─────────────────────────────────────────────────────────
const memberColumns = computed<DataTableColumn<OrgMember>[]>(() => [
  {
    title: t("auth.org.colMember"),
    subtitle: t("auth.org.colMemberSub"),
    key: "member",
    minWidth: 240,
    render: (row) =>
      h("div", { style: { display: "flex", alignItems: "center", gap: "10px" } }, [
        h(
          "div",
          {
            style: {
              width: "30px", height: "30px", borderRadius: "50%", flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "12px", fontWeight: 700, color: "#fff",
              backgroundColor: ROLE_COLORS[row.role] || "#6b7280",
            },
          },
          (row.firstName?.[0] || row.username[0] || "?").toUpperCase(),
        ),
        h("div", { style: { display: "flex", flexDirection: "column", minWidth: 0 } }, [
          h("span", { style: { fontWeight: 600 } }, `${row.firstName} ${row.lastName}`),
          h("span", { style: { fontSize: "11px", color: "var(--text-muted, #94a3b8)" } }, row.email),
        ]),
      ]),
  },
  {
    title: t("auth.org.colRole"),
    subtitle: t("auth.org.colRoleSub"),
    key: "role",
    width: 170,
    render: (row) => h(TfoBadge, { variant: ROLE_BADGE[row.role] ?? "default" }, { default: () => getRoleLabel(row.role) }),
  },
  {
    title: t("auth.org.colStatus"),
    subtitle: t("auth.org.colStatusSub"),
    key: "status",
    width: 130,
    render: (row) =>
      h(TfoBadge, { variant: row.isActive ? "success" : "default" }, { default: () => row.isActive ? t("auth.org.statusActive") : t("auth.org.statusInactive") }),
  },
  {
    title: t("auth.org.colLastLogin"),
    subtitle: t("auth.org.colLastLoginSub"),
    key: "lastLoginAt",
    width: 200,
    render: (row) => timeCell(row.lastLoginAt),
  },
]);

const apiKeyColumns = computed<DataTableColumn<ApiKey>[]>(() => [
  {
    title: t("auth.org.colKeyName"),
    subtitle: t("auth.org.colKeyNameSub"),
    key: "name",
    minWidth: 200,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column" } }, [
        h("span", { style: { fontWeight: 600 } }, row.name),
        h("span", { style: { fontSize: "11px", fontFamily: "monospace", color: "var(--text-muted, #94a3b8)" } }, `${row.keyHint}…`),
      ]),
  },
  {
    title: t("auth.org.colKeyType"),
    subtitle: t("auth.org.colKeyTypeSub"),
    key: "keyType",
    width: 150,
    render: (row) => h(TfoBadge, { variant: "info" }, { default: () => row.keyType }),
  },
  {
    title: t("auth.org.colKeyStatus"),
    subtitle: t("auth.org.colKeyStatusSub"),
    key: "isActive",
    width: 130,
    render: (row) =>
      h(TfoBadge, { variant: row.isActive ? "success" : "error" }, { default: () => row.isActive ? t("auth.org.statusActive") : t("auth.org.revokedBadge") }),
  },
  {
    title: t("auth.org.colKeyCreated"),
    subtitle: t("auth.org.colKeyCreatedSub"),
    key: "createdAt",
    width: 190,
    render: (row) => timeCell(row.createdAt),
  },
  {
    title: t("auth.org.colKeyLastUsed"),
    subtitle: t("auth.org.colKeyLastUsedSub"),
    key: "lastUsedAt",
    width: 190,
    render: (row) => timeCell(row.lastUsedAt),
  },
  createActionColumn<ApiKey>(
    [{ key: "rotate", icon: "renew", label: t("auth.org.rotate") }],
    (key, row) => { if (key === "rotate") rotateApiKey(row.id); },
    { width: 90 },
  ),
]);

// ── Actions (unchanged behaviour) ─────────────────────────────────────────────
async function saveSettings() {
  if (!org.value || !isCreator.value) return;
  savingSettings.value = true;
  try {
    if (!config.useMock) {
      await iamClient.patch(`/organizations/${org.value.id}`, { name: orgNameEdit.value.trim() });
    }
    org.value.name = orgNameEdit.value.trim();
    editingSettings.value = false;
  } catch (err: unknown) {
    error.value = getApiErrorMessage(err, t("auth.org.saveFailed"));
  } finally {
    savingSettings.value = false;
  }
}

async function inviteMember() {
  if (!org.value || !isAdmin.value) return;
  inviteError.value = null;
  if (!inviteEmail.value.trim()) {
    inviteError.value = t("auth.emailRequired");
    return;
  }
  inviting.value = true;
  try {
    if (config.useMock) {
      await new Promise((r) => setTimeout(r, 300));
      const email = inviteEmail.value.trim();
      members.value = [
        ...members.value,
        {
          id: `user-invited-${Date.now()}`,
          username: email.split("@")[0],
          email,
          firstName: email.split("@")[0],
          lastName: "",
          role: inviteRole.value,
          isOrganizationCreator: false,
          isActive: true,
          lastLoginAt: null,
        },
      ];
    } else {
      const newMember = await iamClient.post<OrgMember>(`/organizations/${org.value.id}/invite`, {
        email: inviteEmail.value.trim(),
        role: inviteRole.value,
      });
      members.value = [...members.value, newMember];
    }
    showInvite.value = false;
    inviteEmail.value = "";
    inviteRole.value = "developer";
  } catch (err: unknown) {
    inviteError.value = getApiErrorMessage(err, t("auth.org.inviteFailed"));
  } finally {
    inviting.value = false;
  }
}

async function rotateApiKey(keyId: string) {
  if (!org.value) return;
  rotatingKeyId.value = keyId;
  newKeySecret.value = null;
  try {
    if (config.useMock) {
      await new Promise((r) => setTimeout(r, 300));
      newKeySecret.value = `tfo_live_${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
    } else {
      const result = await iamClient.post<{ secret: string }>(`/organizations/${org.value.id}/api-keys/${keyId}/rotate`);
      newKeySecret.value = result.secret;
    }
  } catch (err: unknown) {
    error.value = getApiErrorMessage(err, t("auth.org.rotateFailed"));
  } finally {
    rotatingKeyId.value = null;
  }
}

function copyNewKeySecret() {
  if (newKeySecret.value) navigator.clipboard.writeText(newKeySecret.value);
}
function copyOrgId() {
  navigator.clipboard.writeText(org.value?.id || "");
}

onMounted(loadOrganization);
</script>

<template>
  <div class="page organization-view">
    <!-- Page header -->
    <TfoPageHeader
      :title="t('auth.org.pageTitle')"
      :subtitle="t('auth.org.subtitle')"
      icon="carbon:enterprise"
    >
      <template #actions>
        <TfoButton v-if="isAdmin" variant="primary" size="sm" @click="showInvite = true">
          <template #icon-left><TfoIcon icon="carbon:user-follow" /></template>
          {{ t('auth.org.inviteMember') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" :disabled="isLoading" @click="loadOrganization">
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- Stat panel row -->
    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in statCards" :key="i" v-bind="card" />
    </div>

    <!-- Filter -->
    <TfoFilterSection :title="t('auth.org.filterTitle')" icon="filter">
      <div class="filter-row">
        <TfoTextInput
          v-model:value="search"
          :placeholder="t('auth.org.searchPlaceholder')"
          class="org-filter__search"
        />
        <TfoSelect
          v-model:value="roleFilter"
          multiple
          clearable
          :options="ROLE_FILTER_OPTIONS"
          :placeholder="t('auth.org.filterAllRoles')"
          class="org-filter__select"
        />
        <TfoSelect
          v-model:value="statusFilter"
          multiple
          clearable
          :options="STATUS_OPTIONS"
          :placeholder="t('auth.org.filterAllStatuses')"
          class="org-filter__select"
        />
      </div>
    </TfoFilterSection>

    <!-- Graph -->
    <TfoSectionCard :title="t('auth.org.chartTitle')" icon="carbon:chart-bar">
      <TfoChartPanel
        widget-id="ORG10001"
        signal="events"
        icon="chart-bar"
        unit="members"
        chart-type="bar"
        :title="t('auth.org.chartTitle')"
        :subtitle="t('auth.org.chartSubtitle')"
        :description="t('auth.org.chartSubtitle')"
        :option="roleChartOption"
        :loading="isLoading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Tabs (n-tabs-rail segment) -->
    <TfoCard>
      <n-tabs v-model:value="activeTab" type="segment" justify-content="start">
        <n-tab-pane name="members" :tab="t('auth.org.tabMembers')">
          <TfoSectionCard :title="t('auth.org.tabMembers')" icon="carbon:group">
            <TfoDataTable
              :columns="memberColumns"
              :data="filteredMembers"
              :row-key="(r: OrgMember) => r.id"
              size="small"
              :scroll-x="740"
              :loading="isLoading"
              show-count
              :count-label="t('auth.org.membersCountLabel')"
              searchable
              :search-placeholder="t('auth.org.searchPlaceholder')"
              :search-columns="['firstName', 'lastName', 'email', 'role']"
              exportable
              export-filename="organization-members"
            />
          </TfoSectionCard>
        </n-tab-pane>

        <n-tab-pane name="api-keys" :tab="t('auth.org.tabApiKeys')">
          <TfoSectionCard :title="t('auth.org.tabApiKeys')" icon="carbon:api-key">
            <div v-if="newKeySecret" class="org-new-secret">
              <TfoIcon icon="carbon:warning-alt" :size="16" />
              <code class="org-new-secret__value">{{ newKeySecret }}</code>
              <TfoButton variant="ghost" size="sm" @click="copyNewKeySecret">{{ t('common.copy') }}</TfoButton>
              <span class="org-new-secret__warn">{{ t('auth.org.secretWarning') }}</span>
            </div>
            <TfoDataTable
              :columns="apiKeyColumns"
              :data="apiKeys"
              :row-key="(r: ApiKey) => r.id"
              size="small"
              :scroll-x="900"
              :loading="isLoading"
              show-count
              :count-label="t('auth.org.apiKeysCountLabel')"
              searchable
              :search-placeholder="t('auth.org.apiKeysSearchPlaceholder')"
              :search-columns="['name', 'keyType']"
              exportable
              export-filename="organization-api-keys"
            />
          </TfoSectionCard>
        </n-tab-pane>

        <n-tab-pane name="settings" :tab="t('auth.org.tabSettings')">
          <TfoSectionCard :title="t('auth.org.tabSettings')" icon="carbon:settings">
            <div v-if="!isCreator" class="org-permission-notice">
              <TfoIcon icon="carbon:locked" :size="18" />
              <span>{{ t('auth.org.creatorOnlyNotice') }}</span>
            </div>
            <div v-else class="org-settings">
              <div class="org-settings__field">
                <label class="org-settings__label">{{ t('auth.org.orgNameLabel') }}</label>
                <div class="org-settings__row">
                  <TfoTextInput v-model:value="orgNameEdit" :disabled="!editingSettings || savingSettings" />
                  <template v-if="editingSettings">
                    <TfoButton variant="primary" size="sm" :disabled="savingSettings" @click="saveSettings">
                      {{ t('auth.org.save') }}
                    </TfoButton>
                    <TfoButton variant="ghost" size="sm" :disabled="savingSettings" @click="editingSettings = false; orgNameEdit = org?.name || ''">
                      {{ t('common.cancel') }}
                    </TfoButton>
                  </template>
                  <TfoButton v-else variant="ghost" size="sm" @click="editingSettings = true">
                    <template #icon-left><TfoIcon icon="carbon:edit" /></template>
                    {{ t('auth.org.edit') }}
                  </TfoButton>
                </div>
              </div>
              <div class="org-settings__field">
                <label class="org-settings__label">{{ t('auth.org.orgIdLabel') }}</label>
                <div class="org-settings__row">
                  <code class="org-settings__id">{{ org?.id }}</code>
                  <TfoButton variant="ghost" size="sm" @click="copyOrgId">
                    <template #icon-left><TfoIcon icon="carbon:copy" /></template>
                    {{ t('common.copy') }}
                  </TfoButton>
                </div>
              </div>
            </div>
          </TfoSectionCard>
        </n-tab-pane>
      </n-tabs>
    </TfoCard>

    <!-- Invite modal -->
    <TfoModal
      :show="showInvite"
      preset="card"
      :title="t('auth.org.inviteNewMember')"
      :width="480"
      @update:show="showInvite = $event"
    >
      <div class="org-invite">
        <div class="org-invite__field">
          <label class="org-settings__label">{{ t('auth.email') }}</label>
          <TfoTextInput
            v-model:value="inviteEmail"
            :placeholder="t('auth.org.inviteEmailPlaceholder')"
            :disabled="inviting"
            @update:value="inviteError = null"
          />
        </div>
        <div class="org-invite__field">
          <label class="org-settings__label">{{ t('auth.org.roleLabel') }}</label>
          <TfoSelect v-model:value="inviteRole" :options="ROLE_OPTIONS" :disabled="inviting" />
        </div>
        <p v-if="inviteError" class="org-invite__error">{{ inviteError }}</p>
      </div>
      <template #action>
        <div class="org-invite__actions">
          <TfoButton variant="ghost" @click="showInvite = false; inviteError = null">{{ t('common.cancel') }}</TfoButton>
          <TfoButton variant="primary" :disabled="inviting" @click="inviteMember">{{ t('auth.org.sendInvite') }}</TfoButton>
        </div>
      </template>
    </TfoModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/auth/organization-management.scss"></style>
