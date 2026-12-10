<script setup lang="ts">
import { h, ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoTableActionMenu from '@/platform/components/tables/TfoTableActionMenu.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { TfoSelect, TfoFilterSection, TfoBadge, TfoSwitch, timeCell } from "@/platform";
import {
  NButton,
  NTag,
  NSwitch,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NText,
  useMessage,
  useDialog,
} from "naive-ui";
import type {
  FormInst,
  FormRules,
  DataTableColumns,
  SelectOption,
} from "naive-ui";
import { retentionApi } from "@/api/retention";
import type {
  RetentionPolicy,
  CreateRetentionPolicyRequest,
  UpdateRetentionPolicyRequest,
  DataType,
} from "@/types/retention";
import {
  DATA_TYPES,
  RETENTION_POLICY_STATUS,
  formatRetentionDays,
  getRetentionPolicyStatus,
} from "@/types/retention";

const emit = defineEmits<{
  "stats-updated": [
    stats: {
      totalPolicies: number;
      activePolicies: number;
      customPolicies: number;
      archiveEnabled: number;
    },
  ];
}>();

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();

// ==================== DATA ====================

const policies = ref<RetentionPolicy[]>([]);
const loading = ref(false);

// Data-type + status are multi-select, filtered client-side (empty array = all).
const filterDataType = ref<DataType[]>([]);
const filterIncludeDefaults = ref(true);
const filterStatus = ref<Array<"active" | "inactive">>([]);

const dataTypeFilterOptions = computed<SelectOption[]>(() =>
  Object.entries(DATA_TYPES).map(([key, val]) => ({
    label: val.label,
    value: key as DataType,
  })),
);

const statusFilterOptions = computed<SelectOption[]>(() => [
  { label: t("settings.retention.status.enabled"), value: "active" },
  { label: t("settings.retention.status.disabled"), value: "inactive" },
]);

// Client-side data-type + status filters layered on top of the fetched policies.
const filteredPolicies = computed<RetentionPolicy[]>(() => {
  let list = policies.value;
  if (filterDataType.value.length)
    list = list.filter((p) => filterDataType.value.includes(p.dataType));
  if (filterStatus.value.length)
    list = list.filter((p) =>
      filterStatus.value.includes(p.isActive ? "active" : "inactive"),
    );
  return list;
});

const dataTypeOptions = Object.entries(DATA_TYPES).map(([key, val]) => ({
  label: val.label,
  value: key as DataType,
}));

// ==================== FETCH ====================

async function fetchPolicies() {
  loading.value = true;
  try {
    // Data-type is filtered client-side (multi-select); fetch every type and
    // only pass the default-inclusion flag to the server.
    policies.value = await retentionApi.listPolicies({
      includeDefaults: filterIncludeDefaults.value,
    });
    emit("stats-updated", {
      totalPolicies: policies.value.length,
      activePolicies: policies.value.filter((p) => p.isActive).length,
      customPolicies: policies.value.filter((p) => !p.isDefault).length,
      archiveEnabled: policies.value.filter((p) => p.archiveEnabled).length,
    });
  } catch (error) {
    message.error(t("settings.retention.messages.fetchFailed"));
    console.error(error);
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  fetchPolicies();
}

function handleResetFilters() {
  filterDataType.value = [];
  filterIncludeDefaults.value = true;
  filterStatus.value = [];
  fetchPolicies();
}

onMounted(() => {
  fetchPolicies();
});

// ==================== COLUMNS ====================

type RetentionColumn = DataTableColumns<RetentionPolicy>[number] & {
  subtitle?: string;
};

const columns = computed<RetentionColumn[]>(() => [
  {
    title: t("settings.retention.table.name"),
    subtitle: t("settings.retention.table.nameSub"),
    key: "name",
    minWidth: 240,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render(row) {
      return h("div", { class: "policy-name-cell" }, [
        h(
          NText,
          {
            strong: true,
            style: "font-size: 14px; font-weight: 600; display: block",
          },
          { default: () => row.name },
        ),
        row.description
          ? h(
              NText,
              {
                depth: 3,
                style: "font-size: 12px; display: block; margin-top: 2px",
              },
              { default: () => row.description },
            )
          : null,
      ]);
    },
  },
  {
    title: t("settings.retention.table.dataType"),
    subtitle: t("settings.retention.table.dataTypeSub"),
    key: "dataType",
    width: 140,
    sorter: (a, b) => a.dataType.localeCompare(b.dataType),
    render(row) {
      const typeInfo = DATA_TYPES[row.dataType];
      const hexColor = typeInfo?.hexColor || "#64748b";
      return h(
        NTag,
        {
          color: {
            color: `${hexColor}26`,
            borderColor: hexColor,
            textColor: hexColor,
          },
          size: "small",
        },
        {
          icon: () => h(TfoIcon, { icon: typeInfo?.icon || "carbon:document" }),
          default: () => typeInfo?.label || row.dataType,
        },
      );
    },
  },
  {
    title: t("settings.retention.table.retention"),
    subtitle: t("settings.retention.table.retentionSub"),
    key: "retentionDays",
    width: 140,
    sorter: (a, b) => a.retentionDays - b.retentionDays,
    render(row) {
      return h(NText, null, {
        default: () => formatRetentionDays(row.retentionDays),
      });
    },
  },
  {
    title: t("settings.retention.table.status"),
    subtitle: t("settings.retention.table.statusSub"),
    key: "status",
    width: 130,
    sorter: (a, b) =>
      getRetentionPolicyStatus(a).localeCompare(getRetentionPolicyStatus(b)),
    render(row) {
      const status = getRetentionPolicyStatus(row);
      const statusInfo = RETENTION_POLICY_STATUS[status];
      return h(
        NTag,
        {
          type: statusInfo.color as "success" | "info" | "default",
          size: "small",
        },
        { default: () => statusInfo.label },
      );
    },
  },
  {
    title: t("settings.retention.table.archive"),
    subtitle: t("settings.retention.table.archiveSub"),
    key: "archiveEnabled",
    width: 180,
    sorter: (a, b) => Number(a.archiveEnabled) - Number(b.archiveEnabled),
    render(row) {
      if (!row.archiveEnabled) {
        return h(NText, { depth: 3 }, { default: () => t("settings.retention.status.disabled") });
      }
      const destination = row.archiveDestination || t("settings.retention.status.enabled");
      return h(
        NTag,
        { type: "success", size: "small", style: "max-width: 100%;" },
        {
          default: () =>
            h(
              "span",
              {
                style:
                  "display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 140px;",
                title: destination,
              },
              destination,
            ),
        },
      );
    },
  },
  {
    title: t("settings.retention.table.lastEnforced"),
    subtitle: t("settings.retention.table.lastEnforcedSub"),
    key: "lastEnforcedAt",
    width: 170,
    sorter: (a, b) => (a.lastEnforcedAt || 0) - (b.lastEnforcedAt || 0),
    render(row) {
      if (!row.lastEnforcedAt)
        return h(NText, { depth: 3 }, { default: () => t("settings.retention.status.never") });
      return timeCell(row.lastEnforcedAt);
    },
  },
  {
    title: t("settings.retention.table.actions"),
    key: "actions",
    width: 80,
    align: "center" as const,
    fixed: "right" as const,
    render(row) {
      const isDefault = row.isDefault;

      return h(TfoTableActionMenu, {
        actions: [
          {
            key: 'edit',
            icon: 'carbon:edit',
            label: t("settings.retention.actions.edit"),
            disabled: isDefault,
          },
          row.isActive
            ? {
                key: 'deactivate',
                icon: 'carbon:pause',
                label: t("settings.retention.actions.deactivate"),
                disabled: isDefault,
              }
            : {
                key: 'activate',
                icon: 'carbon:play',
                label: t("settings.retention.actions.activate"),
                disabled: isDefault,
              },
          { type: 'divider' as const },
          {
            key: 'delete',
            icon: 'carbon:trash-can',
            label: t("settings.retention.actions.delete"),
            danger: true,
            disabled: isDefault,
          },
        ],
        onAction: (key: string) => {
          switch (key) {
            case 'edit':
              openEditModal(row);
              break;
            case 'activate':
              handleActivate(row);
              break;
            case 'deactivate':
              handleDeactivate(row);
              break;
            case 'delete':
              dialog.warning({
                title: t("settings.retention.dialog.deleteTitle"),
                content: t("settings.retention.dialog.deleteContent", { name: row.name }),
                positiveText: t("settings.retention.actions.delete"),
                negativeText: t("common.cancel"),
                onPositiveClick: () => handleDelete(row),
              });
              break;
          }
        },
      });
    },
  },
]);

// ==================== FORM TABS ====================

type RetentionFormTab = "general" | "archive";

const activeCreateTab = ref<RetentionFormTab>("general");
const activeEditTab = ref<RetentionFormTab>("general");

const retentionFormTabs = computed<
  {
    key: RetentionFormTab;
    label: string;
    icon: string;
  }[]
>(() => [
  { key: "general", label: t("settings.retention.formTabs.general"), icon: "carbon:settings" },
  { key: "archive", label: t("settings.retention.formTabs.archive"), icon: "carbon:archive" },
]);

const retentionTabDescriptions = computed<Record<RetentionFormTab, string>>(() => ({
  general: t("settings.retention.formTabs.generalDesc"),
  archive: t("settings.retention.formTabs.archiveDesc"),
}));

// ==================== CREATE MODAL ====================

const showCreateModal = ref(false);
const createFormRef = ref<FormInst | null>(null);
const createLoading = ref(false);

const createForm = ref<CreateRetentionPolicyRequest>({
  name: "",
  description: "",
  dataType: "logs",
  retentionDays: 30,
  archiveEnabled: false,
  archiveDestination: "",
});

const createRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t("settings.retention.validation.nameRequired"), trigger: "blur" }],
  dataType: [
    { required: true, message: t("settings.retention.validation.dataTypeRequired"), trigger: "blur" },
  ],
  retentionDays: [
    {
      required: true,
      type: "number" as const,
      message: t("settings.retention.validation.retentionDaysRequired"),
      trigger: "blur",
    },
  ],
}));

function openCreateModal() {
  activeCreateTab.value = "general";
  createForm.value = {
    name: "",
    description: "",
    dataType: "logs",
    retentionDays: 30,
    archiveEnabled: false,
    archiveDestination: "",
  };
  showCreateModal.value = true;
}

async function handleCreate() {
  try {
    await createFormRef.value?.validate();
  } catch {
    return;
  }

  createLoading.value = true;
  try {
    await retentionApi.createPolicy(createForm.value);
    message.success(t("settings.retention.messages.createSuccess"));
    showCreateModal.value = false;
    fetchPolicies();
  } catch (error) {
    message.error(t("settings.retention.messages.createFailed"));
    console.error(error);
  } finally {
    createLoading.value = false;
  }
}

// ==================== EDIT MODAL ====================

const showEditModal = ref(false);
const editFormRef = ref<FormInst | null>(null);
const editLoading = ref(false);
const editingPolicy = ref<RetentionPolicy | null>(null);

const editForm = ref<UpdateRetentionPolicyRequest>({
  name: "",
  description: "",
  retentionDays: 30,
  archiveEnabled: false,
  archiveDestination: "",
});

function openEditModal(policy: RetentionPolicy) {
  activeEditTab.value = "general";
  editingPolicy.value = policy;
  editForm.value = {
    name: policy.name,
    description: policy.description,
    retentionDays: policy.retentionDays,
    archiveEnabled: policy.archiveEnabled,
    archiveDestination: policy.archiveDestination,
  };
  showEditModal.value = true;
}

async function handleEdit() {
  if (!editingPolicy.value) return;

  try {
    await editFormRef.value?.validate();
  } catch {
    return;
  }

  editLoading.value = true;
  try {
    await retentionApi.updatePolicy(editingPolicy.value.id, editForm.value);
    message.success(t("settings.retention.messages.updateSuccess"));
    showEditModal.value = false;
    fetchPolicies();
  } catch (error) {
    message.error(t("settings.retention.messages.updateFailed"));
    console.error(error);
  } finally {
    editLoading.value = false;
  }
}

// ==================== ACTIONS ====================

async function handleActivate(policy: RetentionPolicy) {
  try {
    await retentionApi.activatePolicy(policy.id);
    message.success(t("settings.retention.messages.activateSuccess"));
    fetchPolicies();
  } catch (error) {
    message.error(t("settings.retention.messages.activateFailed"));
    console.error(error);
  }
}

async function handleDeactivate(policy: RetentionPolicy) {
  try {
    await retentionApi.deactivatePolicy(policy.id);
    message.success(t("settings.retention.messages.deactivateSuccess"));
    fetchPolicies();
  } catch (error) {
    message.error(t("settings.retention.messages.deactivateFailed"));
    console.error(error);
  }
}

async function handleDelete(policy: RetentionPolicy) {
  try {
    await retentionApi.deletePolicy(policy.id);
    message.success(t("settings.retention.messages.deleteSuccess"));
    fetchPolicies();
  } catch (error) {
    message.error(t("settings.retention.messages.deleteFailed"));
    console.error(error);
  }
}

defineExpose({ openCreateModal });
</script>

<template>
  <div class="retention-policies">
    <!-- Filters -->
    <TfoFilterSection
      :title="t('settings.retention.filterSection.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredPolicies.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredPolicies.length }}</span>
          / {{ policies.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="handleSearch"
          >
            <template #icon><TfoIcon icon="carbon:checkmark" /></template>
            {{ t('common.apply') }}
          </NButton>
          <NButton
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="handleResetFilters"
          >
            <template #icon><TfoIcon icon="carbon:restart" /></template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="document" />
            {{ t('settings.retention.filters.dataType') }}
          </label>
          <TfoSelect
            v-model:value="filterDataType"
            :options="dataTypeFilterOptions"
            :placeholder="t('settings.retention.filters.allDataTypes')"
            size="small"
            class="filter-select"
            multiple
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="flag" />
            {{ t('settings.retention.filters.status') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusFilterOptions"
            :placeholder="t('settings.retention.filters.allStatuses')"
            size="small"
            class="filter-select"
            multiple
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="data-backup" />
            {{ t('settings.retention.filters.defaults') }}
          </label>
          <div class="filter-switch-control">
            <TfoSwitch
              v-model:value="filterIncludeDefaults"
              @update:value="handleSearch"
            />
          </div>
        </div>
      </div>
    </TfoFilterSection>

    <!-- datatableId: RET30001 -->
    <TfoDataTable
      :title="t('settings.retention.section.title')"
      icon="data-backup"
      :columns="columns"
      :data="filteredPolicies"
      :loading="loading"
      :page-size="20"
      :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
      :scroll-x="1080"
      :row-key="(row: RetentionPolicy) => row.id"
      size="small"
      searchable
      :search-placeholder="t('settings.retention.searchPlaceholder')"
      exportable
      export-filename="retention-policies"
      show-count
      :count-label="t('settings.retention.section.title')"
    />

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('settings.retention.modal.createTitle')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :segmented="{ footer: 'soft' }"
    >
      <NForm
        ref="createFormRef"
        :model="createForm"
        :rules="createRules"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeCreateTab"
          :tabs="retentionFormTabs"
          :descriptions="retentionTabDescriptions"
          boxed
        >
          <template #general>
                <NFormItem
                  :label="t('settings.retention.form.name')"
                  path="name"
                >
                  <NInput
                    v-model:value="createForm.name"
                    :placeholder="t('settings.retention.form.namePlaceholder')"
                  />
                </NFormItem>
                <NFormItem
                  :label="t('settings.retention.form.dataType')"
                  path="dataType"
                >
                  <TfoSelect
                    v-model:value="createForm.dataType"
                    :options="dataTypeOptions"
                  />
                </NFormItem>
                <NFormItem
                  :label="t('settings.retention.form.retentionDays')"
                  path="retentionDays"
                >
                  <NInputNumber
                    v-model:value="createForm.retentionDays"
                    :min="1"
                    :max="3650"
                    style="width: 200px"
                  >
                    <template #suffix>
                      {{ t('settings.retention.form.days') }}
                    </template>
                  </NInputNumber>
                </NFormItem>
                <NFormItem
                  :label="t('settings.retention.form.description')"
                  path="description"
                >
                  <NInput
                    v-model:value="createForm.description"
                    type="textarea"
                    :placeholder="t('settings.retention.form.descriptionPlaceholder')"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                  />
                </NFormItem>
          </template>

          <template #archive>
                <p class="section-hint">
                  {{ t('settings.retention.archive.hint') }}
                </p>
                <div class="archive-toggle">
                  <NSwitch v-model:value="createForm.archiveEnabled" />
                  <div class="archive-toggle-text">
                    <NText strong>
                      {{ t('settings.retention.archive.enableLabel') }}
                    </NText>
                    <NText
                      depth="3"
                      style="font-size: 12px; display: block; margin-top: 2px"
                    >
                      {{ t('settings.retention.archive.enableDesc') }}
                    </NText>
                  </div>
                </div>
                <NFormItem
                  v-if="createForm.archiveEnabled"
                  :label="t('settings.retention.archive.destination')"
                  path="archiveDestination"
                  style="margin-top: 16px"
                >
                  <NInput
                    v-model:value="createForm.archiveDestination"
                    placeholder="s3://bucket/path"
                  />
                  <template #feedback>
                    <span class="form-hint">{{ t('settings.retention.archive.destinationHint') }}</span>
                  </template>
                </NFormItem>
          </template>
        </TfoVerticalTabs>
      </NForm>

      <template #footer>
        <div class="tfo-modal-footer">
          <NButton
            type="primary"
            ghost
            @click="showCreateModal = false"
          >
            {{ t('common.cancel') }}
          </NButton>
          <NButton
            type="primary"
            :disabled="!createForm.name.trim()"
            :loading="createLoading"
            @click="handleCreate"
          >
            {{ t('settings.retention.actions.createPolicy') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :segmented="{ footer: 'soft' }"
    >
      <template #header>
        <div class="modal-header">
          <TfoIcon
            icon="carbon:edit"
            class="modal-header-icon"
          />
          <div class="modal-header-text">
            <span class="modal-header-title">{{ t('settings.retention.modal.editTitle') }}</span>
            <span
              v-if="editingPolicy"
              class="modal-header-subtitle"
              :title="editingPolicy.name"
            >{{
              editingPolicy.name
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
          :tabs="retentionFormTabs"
          :descriptions="retentionTabDescriptions"
          boxed
        >
          <template #general>
                <NFormItem
                  :label="t('settings.retention.form.name')"
                  path="name"
                >
                  <NInput v-model:value="editForm.name" />
                </NFormItem>
                <NFormItem
                  :label="t('settings.retention.form.retentionDays')"
                  path="retentionDays"
                >
                  <NInputNumber
                    v-model:value="editForm.retentionDays"
                    :min="1"
                    :max="3650"
                    style="width: 200px"
                  >
                    <template #suffix>
                      {{ t('settings.retention.form.days') }}
                    </template>
                  </NInputNumber>
                </NFormItem>
                <NFormItem
                  :label="t('settings.retention.form.description')"
                  path="description"
                >
                  <NInput
                    v-model:value="editForm.description"
                    type="textarea"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                  />
                </NFormItem>
          </template>

          <template #archive>
                <p class="section-hint">
                  {{ t('settings.retention.archive.hint') }}
                </p>
                <div class="archive-toggle">
                  <NSwitch v-model:value="editForm.archiveEnabled" />
                  <div class="archive-toggle-text">
                    <NText strong>
                      {{ t('settings.retention.archive.enableLabel') }}
                    </NText>
                    <NText
                      depth="3"
                      style="font-size: 12px; display: block; margin-top: 2px"
                    >
                      {{ t('settings.retention.archive.enableDesc') }}
                    </NText>
                  </div>
                </div>
                <NFormItem
                  v-if="editForm.archiveEnabled"
                  :label="t('settings.retention.archive.destination')"
                  path="archiveDestination"
                  style="margin-top: 16px"
                >
                  <NInput
                    v-model:value="editForm.archiveDestination"
                    placeholder="s3://bucket/path"
                  />
                  <template #feedback>
                    <span class="form-hint">{{ t('settings.retention.archive.destinationHint') }}</span>
                  </template>
                </NFormItem>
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
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/retention/components/RetentionPolicies.scss"></style>
