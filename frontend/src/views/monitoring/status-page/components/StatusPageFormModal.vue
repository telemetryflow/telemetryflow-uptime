<script setup lang="ts">
/**
 * Status Page Form Modal - Vertical Tabs Style
 * TASK-10: Create/Edit status page form with vertical tabs layout
 * Based on MonitorFormModal pattern
 */

import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NSwitch,
  NButton,
  NDivider,
  NTag,
  NColorPicker,
  NPopconfirm,
  NText,
  useMessage,
} from "naive-ui";
import type { FormInst } from "naive-ui";
import type {
  StatusPage,
  CreateStatusPageRequest,
  UpdateStatusPageRequest,
  StatusPageMonitor,
} from "@/types/statuspage";
import type { Monitor } from "@/types/uptime";
import { uptimeApi } from "@/api/uptime";
import { TfoSelect } from "@/platform";
import { whiteLabelConfig, brandDefaults } from "@/config/whitelabel";

const props = defineProps<{
  show: boolean;
  statusPage?: StatusPage | null;
}>();

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "save", data: CreateStatusPageRequest | UpdateStatusPageRequest): void;
}>();

const message = useMessage();
const { t } = useI18n();
const formRef = ref<FormInst | null>(null);

// ==================== FORM TABS ====================

type FormTab = "general" | "monitors" | "branding" | "display";

const activeTab = ref<FormTab>("general");

const formTabs = computed<{ key: FormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("monitoring.statusPage.tabGeneral"), icon: "carbon:settings" },
  { key: "monitors", label: t("monitoring.statusPage.tabMonitors"), icon: "carbon:activity" },
  { key: "branding", label: t("monitoring.statusPage.tabBranding"), icon: "carbon:color-palette" },
  { key: "display", label: t("monitoring.statusPage.tabDisplay"), icon: "carbon:magnify" },
]);

const tabDescriptions = computed<Record<FormTab, string>>(() => ({
  general: t("monitoring.statusPage.tabGeneralDesc"),
  monitors: t("monitoring.statusPage.tabMonitorsDesc"),
  branding: t("monitoring.statusPage.tabBrandingDesc"),
  display: t("monitoring.statusPage.tabDisplayDesc"),
}));

// ==================== MONITORS DATA ====================

const allMonitors = ref<Monitor[]>([]);
const monitorsLoading = ref(false);

interface MonitorGroup {
  id: string;
  name: string;
  monitors: StatusPageMonitor[];
}

const monitorGroups = ref<MonitorGroup[]>([]);

async function fetchMonitors() {
  monitorsLoading.value = true;
  try {
    const result = await uptimeApi.listMonitors({ pageSize: 1000 });
    allMonitors.value = result.data;
  } catch (error) {
    console.error("Failed to fetch monitors:", error);
  } finally {
    monitorsLoading.value = false;
  }
}

// Monitors that are NOT yet added
const availableMonitors = computed(() => {
  const addedMonitorIds = new Set<string>();
  monitorGroups.value.forEach((group) => {
    group.monitors.forEach((m) => addedMonitorIds.add(m.monitorId));
  });
  return allMonitors.value.filter((m) => !addedMonitorIds.has(m.id));
});

const monitorOptions = computed(() => {
  return availableMonitors.value.map((m) => ({
    label: m.name,
    value: m.id,
    status: m.status,
  }));
});

function getMonitorById(monitorId: string): Monitor | undefined {
  return allMonitors.value.find((m) => m.id === monitorId);
}

function addGroup() {
  monitorGroups.value.push({
    id: `group-${Date.now()}`,
    name: `Group ${monitorGroups.value.length + 1}`,
    monitors: [],
  });
}

function removeGroup(groupId: string) {
  const index = monitorGroups.value.findIndex((g) => g.id === groupId);
  if (index !== -1) {
    monitorGroups.value.splice(index, 1);
  }
}

function addMonitorToGroup(groupId: string, monitorId: string) {
  const group = monitorGroups.value.find((g) => g.id === groupId);
  const monitor = allMonitors.value.find((m) => m.id === monitorId);

  if (group && monitor) {
    group.monitors.push({
      monitorId: monitor.id,
      displayName: monitor.name,
      displayOrder: group.monitors.length + 1,
      isVisible: true,
    });
  }
}

function removeMonitorFromGroup(groupId: string, monitorId: string) {
  const group = monitorGroups.value.find((g) => g.id === groupId);
  if (group) {
    const index = group.monitors.findIndex((m) => m.monitorId === monitorId);
    if (index !== -1) {
      group.monitors.splice(index, 1);
    }
  }
}

// ==================== FORM DATA ====================

const form = ref<{
  // General
  title: string;
  slug: string;
  description: string;
  isPublic: boolean;

  // Branding
  brandColor: string;
  headerText: string;
  footerText: string;
  logoUrl: string;
  faviconUrl: string;
  supportUrl: string;
  customCss: string;

  // Display
  showUptimePercentage: boolean;
  showResponseTime: boolean;
  showIncidentHistory: boolean;
  showMaintenanceSchedule: boolean;
  allowSubscriptions: boolean;
  showLegend: boolean;
  historyDays: number;
  theme: "light" | "dark" | "auto";
  googleAnalyticsId: string;
}>({
  title: "",
  slug: "",
  description: "",
  isPublic: true,

  brandColor: "#10B981",
  headerText: "System Status",
  footerText: brandDefaults.poweredBy,
  logoUrl: "",
  faviconUrl: "",
  supportUrl: "",
  customCss: "",

  showUptimePercentage: true,
  showResponseTime: true,
  showIncidentHistory: true,
  showMaintenanceSchedule: true,
  allowSubscriptions: true,
  showLegend: true,
  historyDays: 90,
  theme: "light",
  googleAnalyticsId: "",
});

// ==================== VALIDATION ====================

const formRules = computed(() => ({
  title: [
    { required: true, message: t("monitoring.statusPage.titleRequired"), trigger: "blur" },
    { min: 2, max: 100, message: t("monitoring.statusPage.titleLength"), trigger: "blur" },
  ],
  slug: [
    { required: true, message: t("monitoring.statusPage.slugRequired"), trigger: "blur" },
    {
      pattern: /^[a-z0-9-]+$/,
      message: t("monitoring.statusPage.slugPattern"),
      trigger: "blur",
    },
  ],
}));

// ==================== COMPUTED ====================

const isEditMode = computed(() => !!props.statusPage);
const modalTitle = computed(() =>
  isEditMode.value
    ? t("monitoring.statusPage.editStatusPage")
    : t("monitoring.statusPage.createStatusPage"),
);

// ==================== WATCH FOR EDIT MODE ====================

watch(
  () => props.show,
  (newVal) => {
    if (newVal) {
      activeTab.value = "general";
      fetchMonitors();

      if (props.statusPage) {
        // Edit mode - populate form
        form.value = {
          title: props.statusPage.title,
          slug: props.statusPage.slug,
          description: props.statusPage.description || "",
          isPublic: props.statusPage.isPublic,

          brandColor: props.statusPage.branding.brandColor || "#10B981",
          headerText: props.statusPage.branding.headerText || "System Status",
          footerText: props.statusPage.branding.footerText || brandDefaults.poweredBy,
          logoUrl: props.statusPage.branding.logoUrl || "",
          faviconUrl: props.statusPage.branding.faviconUrl || "",
          supportUrl: props.statusPage.branding.supportUrl || "",
          customCss: props.statusPage.branding.customCss || "",

          showUptimePercentage: props.statusPage.display.showUptimePercentage,
          showResponseTime: props.statusPage.display.showResponseTime,
          showIncidentHistory: props.statusPage.display.showIncidentHistory,
          showMaintenanceSchedule: props.statusPage.display.showMaintenanceSchedule,
          allowSubscriptions: props.statusPage.display.allowSubscriptions,
          showLegend: props.statusPage.display.showLegend,
          historyDays: props.statusPage.display.historyDays,
          theme: "light",
          googleAnalyticsId: "",
        };

        // Load monitor groups
        loadMonitorGroups(props.statusPage);
      } else {
        // Create mode - reset form
        form.value = {
          title: "",
          slug: "",
          description: "",
          isPublic: true,

          brandColor: "#10B981",
          headerText: "System Status",
          footerText: brandDefaults.poweredBy,
          logoUrl: "",
          faviconUrl: "",
          supportUrl: "",
          customCss: "",

          showUptimePercentage: true,
          showResponseTime: true,
          showIncidentHistory: true,
          showMaintenanceSchedule: true,
          allowSubscriptions: true,
          showLegend: true,
          historyDays: 90,
          theme: "light",
          googleAnalyticsId: "",
        };

        // Initialize with one default group
        monitorGroups.value = [
          {
            id: "group-default",
            name: "Services",
            monitors: [],
          },
        ];
      }
    }
  }
);

function loadMonitorGroups(page: StatusPage) {
  const groupMap = new Map<string, StatusPageMonitor[]>();

  page.monitors.forEach((m) => {
    const groupName = m.groupName || "Default";
    if (!groupMap.has(groupName)) {
      groupMap.set(groupName, []);
    }
    groupMap.get(groupName)!.push(m);
  });

  monitorGroups.value = Array.from(groupMap.entries()).map(([name, monitors], idx) => ({
    id: `group-${idx}`,
    name,
    monitors,
  }));

  if (monitorGroups.value.length === 0) {
    monitorGroups.value.push({
      id: "group-default",
      name: "Services",
      monitors: [],
    });
  }
}

// ==================== ACTIONS ====================

function closeModal() {
  emit("update:show", false);
}

function generateSlug() {
  form.value.slug = form.value.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function handleSave() {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning(t("monitoring.statusPage.fillRequiredFields"));
    activeTab.value = "general";
    return;
  }

  // Build monitors list with group names
  const monitors: StatusPageMonitor[] = [];
  monitorGroups.value.forEach((group) => {
    group.monitors.forEach((m) => {
      monitors.push({
        ...m,
        groupName: group.name,
        displayOrder: monitors.length + 1,
      });
    });
  });

  const data: CreateStatusPageRequest | UpdateStatusPageRequest = {
    title: form.value.title,
    slug: form.value.slug,
    description: form.value.description || undefined,
    isPublic: form.value.isPublic,
    branding: {
      brandColor: form.value.brandColor,
      headerText: form.value.headerText,
      footerText: form.value.footerText,
      logoUrl: form.value.logoUrl || undefined,
      faviconUrl: form.value.faviconUrl || undefined,
      supportUrl: form.value.supportUrl || undefined,
      customCss: form.value.customCss || undefined,
    },
    display: {
      showUptimePercentage: form.value.showUptimePercentage,
      showResponseTime: form.value.showResponseTime,
      showIncidentHistory: form.value.showIncidentHistory,
      showMaintenanceSchedule: form.value.showMaintenanceSchedule,
      allowSubscriptions: form.value.allowSubscriptions,
      showLegend: form.value.showLegend,
      historyDays: form.value.historyDays,
      uptimeRanges: [24, 7, 30, 90],
      theme: form.value.theme,
      googleAnalyticsId: form.value.googleAnalyticsId || undefined,
    },
    monitors,
  };

  emit("save", data);
}

const themeOptions = computed(() => [
  { label: t("monitoring.statusPage.themeLight"), value: "light" },
  { label: t("monitoring.statusPage.themeDark"), value: "dark" },
  { label: t("monitoring.statusPage.themeAuto"), value: "auto" },
]);

const historyDaysOptions = computed(() => [
  { label: t("monitoring.statusPage.daysValue", { n: 7 }), value: 7 },
  { label: t("monitoring.statusPage.daysValue", { n: 14 }), value: 14 },
  { label: t("monitoring.statusPage.daysValue", { n: 30 }), value: 30 },
  { label: t("monitoring.statusPage.daysValue", { n: 60 }), value: 60 },
  { label: t("monitoring.statusPage.daysValue", { n: 90 }), value: 90 },
  { label: t("monitoring.statusPage.daysValue", { n: 180 }), value: 180 },
  { label: t("monitoring.statusPage.daysValue", { n: 365 }), value: 365 },
]);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="modalTitle"
    :style="{ maxWidth: '860px', width: '95vw' }"
    @update:show="$emit('update:show', $event)"
  >
    <NForm
      ref="formRef"
      :model="form"
      :rules="formRules"
      label-placement="top"
    >
      <TfoVerticalTabs
        v-model="activeTab"
        :tabs="formTabs"
        :descriptions="tabDescriptions"
        boxed
      >
        <!-- General Tab -->
        <template #general>
              <NFormItem
                :label="t('monitoring.statusPage.titleLabel')"
                path="title"
              >
                <NInput
                  v-model:value="form.title"
                  :placeholder="t('monitoring.statusPage.titlePlaceholder')"
                  @blur="!isEditMode && generateSlug()"
                />
              </NFormItem>

              <NFormItem
                :label="t('monitoring.statusPage.slug')"
                path="slug"
              >
                <NInput
                  v-model:value="form.slug"
                  :placeholder="t('monitoring.statusPage.slugPlaceholder')"
                >
                  <template #prefix>
                    /status/
                  </template>
                </NInput>
              </NFormItem>

              <NFormItem :label="t('monitoring.statusPage.descriptionOptional')">
                <NInput
                  v-model:value="form.description"
                  type="textarea"
                  :placeholder="t('monitoring.statusPage.descriptionPlaceholder')"
                  :autosize="{ minRows: 2, maxRows: 4 }"
                />
              </NFormItem>

              <NDivider style="margin: 12px 0">
                {{ t('monitoring.statusPage.visibility') }}
              </NDivider>

              <NFormItem :label="t('monitoring.statusPage.publicAccess')">
                <div class="switch-row">
                  <NSwitch v-model:value="form.isPublic" />
                  <NText :depth="form.isPublic ? 1 : 3">
                    {{ form.isPublic ? t('monitoring.statusPage.publicAccessOn') : t('monitoring.statusPage.publicAccessOff') }}
                  </NText>
                </div>
              </NFormItem>
            </template>

            <!-- Monitors Tab -->
            <template #monitors>
              <div class="monitors-section">
                <div class="monitors-header">
                  <NButton
                    size="small"
                    @click="addGroup"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:add" />
                    </template>
                    {{ t('monitoring.statusPage.addGroup') }}
                  </NButton>
                </div>

                <!-- Monitor Groups -->
                <div class="monitor-groups-list">
                  <div
                    v-for="group in monitorGroups"
                    :key="group.id"
                    class="monitor-group-item"
                  >
                    <div class="group-header">
                      <NInput
                        v-model:value="group.name"
                        size="small"
                        :placeholder="t('monitoring.statusPage.groupNamePlaceholder')"
                        class="group-name-input"
                      />
                      <NPopconfirm @positive-click="removeGroup(group.id)">
                        <template #trigger>
                          <NButton
                            text
                            type="error"
                            size="tiny"
                          >
                            <TfoIcon icon="carbon:trash-can" />
                          </NButton>
                        </template>
                        {{ t('monitoring.statusPage.removeGroupConfirm') }}
                      </NPopconfirm>
                    </div>

                    <!-- Monitors in group -->
                    <div class="group-monitors">
                      <div
                        v-for="spm in group.monitors"
                        :key="spm.monitorId"
                        class="monitor-item"
                      >
                        <div class="monitor-info">
                          <NTag
                            v-if="monitorsLoading"
                            type="default"
                            size="small"
                            :bordered="false"
                          >
                            ...
                          </NTag>
                          <NTag
                            v-else
                            :type="getMonitorById(spm.monitorId)?.status === 'up' ? 'success' : getMonitorById(spm.monitorId)?.status === 'down' ? 'error' : getMonitorById(spm.monitorId) ? 'warning' : 'default'"
                            size="small"
                            :bordered="false"
                          >
                            {{ getMonitorById(spm.monitorId)?.status?.toUpperCase() || (getMonitorById(spm.monitorId) ? t('monitoring.statusPage.pendingUpper') : t('monitoring.statusPage.removedUpper')) }}
                          </NTag>
                          <span class="monitor-name">
                            {{ spm.displayName || getMonitorById(spm.monitorId)?.name || spm.monitorId }}
                          </span>
                        </div>
                        <NButton
                          text
                          type="error"
                          size="tiny"
                          @click="removeMonitorFromGroup(group.id, spm.monitorId)"
                        >
                          <TfoIcon icon="carbon:close" />
                        </NButton>
                      </div>

                      <!-- Add monitor to group -->
                      <TfoSelect
                        :placeholder="t('monitoring.statusPage.addMonitorPlaceholder')"
                        :options="monitorOptions"
                        :loading="monitorsLoading"
                        filterable
                        clearable
                        size="small"
                        class="add-monitor-select"
                        @update:value="(id) => { if (id) addMonitorToGroup(group.id, id); }"
                      >
                        <template #empty>
                          <div class="select-empty">
                            {{ t('monitoring.statusPage.allMonitorsAdded') }}
                          </div>
                        </template>
                      </TfoSelect>
                    </div>
                  </div>
                </div>

                <div
                  v-if="monitorGroups.length === 0"
                  class="empty-monitors"
                >
                  <TfoIcon
                    icon="carbon:activity"
                    class="empty-icon"
                  />
                  <p>{{ t('monitoring.statusPage.noMonitorGroups') }}</p>
                  <p class="hint">
                    {{ t('monitoring.statusPage.noMonitorGroupsHint') }}
                  </p>
                </div>
              </div>
            </template>

            <!-- Branding Tab -->
            <template #branding>
              <NFormItem :label="t('monitoring.statusPage.brandColor')">
                <div class="color-picker-row">
                  <NColorPicker
                    v-model:value="form.brandColor"
                    :show-alpha="false"
                  />
                  <NInput
                    v-model:value="form.brandColor"
                    class="color-hex-input"
                  />
                </div>
              </NFormItem>

              <NFormItem :label="t('monitoring.statusPage.headerText')">
                <NInput
                  v-model:value="form.headerText"
                  :placeholder="t('monitoring.statusPage.headerTextPlaceholder')"
                />
              </NFormItem>

              <NFormItem :label="t('monitoring.statusPage.footerText')">
                <NInput
                  v-model:value="form.footerText"
                  type="textarea"
                  :placeholder="brandDefaults.poweredBy"
                  :autosize="{ minRows: 2, maxRows: 3 }"
                />
                <template #feedback>
                  <span class="form-hint">{{ t('monitoring.statusPage.markdownSupported') }}</span>
                </template>
              </NFormItem>

              <NDivider style="margin: 12px 0">
                {{ t('monitoring.statusPage.assets') }}
              </NDivider>

              <NFormItem :label="t('monitoring.statusPage.logoUrlOptional')">
                <NInput
                  v-model:value="form.logoUrl"
                  :placeholder="'https://' + brandDefaults.domain + '/logo.png'"
                />
              </NFormItem>

              <NFormItem :label="t('monitoring.statusPage.faviconUrlOptional')">
                <NInput
                  v-model:value="form.faviconUrl"
                  :placeholder="'https://' + brandDefaults.domain + '/favicon.ico'"
                />
              </NFormItem>

              <NFormItem :label="t('monitoring.statusPage.supportUrlOptional')">
                <NInput
                  v-model:value="form.supportUrl"
                  :placeholder="whiteLabelConfig.links.support || ''"
                />
              </NFormItem>

              <NDivider style="margin: 12px 0">
                {{ t('monitoring.statusPage.customStyling') }}
              </NDivider>

              <NFormItem :label="t('monitoring.statusPage.customCssOptional')">
                <NInput
                  v-model:value="form.customCss"
                  type="textarea"
                  placeholder="/* Custom CSS */"
                  :autosize="{ minRows: 4, maxRows: 8 }"
                  class="code-input"
                />
              </NFormItem>
            </template>

            <!-- Display Tab -->
            <template #display>
              <NFormItem :label="t('monitoring.statusPage.theme')">
                <TfoSelect
                  v-model:value="form.theme"
                  :options="themeOptions"
                />
              </NFormItem>

              <NFormItem :label="t('monitoring.statusPage.historyDays')">
                <TfoSelect
                  v-model:value="form.historyDays"
                  :options="historyDaysOptions"
                />
                <template #feedback>
                  <span class="form-hint">{{ t('monitoring.statusPage.historyDaysHint') }}</span>
                </template>
              </NFormItem>

              <NDivider style="margin: 12px 0">
                {{ t('monitoring.statusPage.visibleElements') }}
              </NDivider>

              <div class="toggle-options">
                <div class="toggle-option">
                  <NSwitch v-model:value="form.showUptimePercentage" />
                  <div class="toggle-label">
                    <span class="toggle-title">{{ t('monitoring.statusPage.toggleUptimeTitle') }}</span>
                    <span class="toggle-desc">{{ t('monitoring.statusPage.toggleUptimeDesc') }}</span>
                  </div>
                </div>

                <div class="toggle-option">
                  <NSwitch v-model:value="form.showResponseTime" />
                  <div class="toggle-label">
                    <span class="toggle-title">{{ t('monitoring.statusPage.toggleResponseTitle') }}</span>
                    <span class="toggle-desc">{{ t('monitoring.statusPage.toggleResponseDesc') }}</span>
                  </div>
                </div>

                <div class="toggle-option">
                  <NSwitch v-model:value="form.showIncidentHistory" />
                  <div class="toggle-label">
                    <span class="toggle-title">{{ t('monitoring.statusPage.toggleIncidentTitle') }}</span>
                    <span class="toggle-desc">{{ t('monitoring.statusPage.toggleIncidentDesc') }}</span>
                  </div>
                </div>

                <div class="toggle-option">
                  <NSwitch v-model:value="form.showMaintenanceSchedule" />
                  <div class="toggle-label">
                    <span class="toggle-title">{{ t('monitoring.statusPage.toggleMaintenanceTitle') }}</span>
                    <span class="toggle-desc">{{ t('monitoring.statusPage.toggleMaintenanceDesc') }}</span>
                  </div>
                </div>

                <div class="toggle-option">
                  <NSwitch v-model:value="form.allowSubscriptions" />
                  <div class="toggle-label">
                    <span class="toggle-title">{{ t('monitoring.statusPage.toggleSubscriptionsTitle') }}</span>
                    <span class="toggle-desc">{{ t('monitoring.statusPage.toggleSubscriptionsDesc') }}</span>
                  </div>
                </div>

                <div class="toggle-option">
                  <NSwitch v-model:value="form.showLegend" />
                  <div class="toggle-label">
                    <span class="toggle-title">{{ t('monitoring.statusPage.toggleLegendTitle') }}</span>
                    <span class="toggle-desc">{{ t('monitoring.statusPage.toggleLegendDesc') }}</span>
                  </div>
                </div>
              </div>

              <NDivider style="margin: 16px 0">
                {{ t('monitoring.statusPage.analytics') }}
              </NDivider>

              <NFormItem :label="t('monitoring.statusPage.gaIdOptional')">
                <NInput
                  v-model:value="form.googleAnalyticsId"
                  placeholder="G-XXXXXXXXXX"
                />
              </NFormItem>
        </template>
      </TfoVerticalTabs>
    </NForm>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          type="primary"
          ghost
          @click="closeModal"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </NButton>
        <NButton
          type="primary"
          @click="handleSave"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ isEditMode ? t('common.saveChanges') : t('monitoring.statusPage.createStatusPage') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageFormModal.scss"></style>