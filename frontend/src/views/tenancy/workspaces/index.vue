<script setup lang="ts">
import { ref, onMounted, computed, reactive, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { getApiErrorMessage } from '@/utils/api-error';
import { Icon } from '@iconify/vue';
import { useMessage, useDialog, NTag, NText } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  TfoSelect,
  TfoFilterSection,
  TfoBadge,
  TfoIcon,
  TfoDataTable,
  TfoStatCard,
  TfoPageHeader,
  timeCell,
  createActionColumn,
} from '@/platform';
import TfoVerticalTabs from '@/platform/components/tabs/TfoVerticalTabs.vue';
import TfoTextInput from '@/platform/components/inputs/TfoTextInput.vue';
import { workspacesApi, type CreateWorkspaceRequest } from '@/api/workspaces';
import { organizationsApi } from '@/api/organizations';
import { tenantsApi } from '@/api/tenants';
import { useAuthStore } from '@/store';
import type { Workspace, Organization, Tenant } from '@/types';
import { getEntityColor } from '@/utils';
import { formatDateTime } from '@/utils/format';
import { WorkspaceNodeGraph, WorkspaceDetailPanel } from './components';
import { regionsApi } from '@/api/regions';
import type { Region } from '@/types';

const { t } = useI18n();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const workspaces = ref<Workspace[]>([]);
const organizations = ref<Organization[]>([]);
const tenants = ref<Tenant[]>([]);
const regions = ref<Region[]>([]);
const isLoading = ref(false);
const searchQuery = ref('');
const selectedOrgs = ref<string[]>([]);
const showCreateModal = ref(false);
const showEditModal = ref(false);
const showDetailPanel = ref(false);
const isCreating = ref(false);
const isUpdating = ref(false);
const selectedWorkspace = ref<Workspace | null>(null);
const selectedDetailWorkspace = ref<Workspace | null>(null);

// View mode
const viewMode = ref<'grid' | 'table' | 'graph'>('table');

// Forms
const createForm = reactive<CreateWorkspaceRequest>({
  name: '',
  slug: '',
  description: '',
  organizationId: '',
});

const editForm = reactive({
  name: '',
  slug: '',
  description: '',
});

// Permissions
const canCreate = computed(() => authStore.hasPermission('workspace:write'));
const canEdit = computed(() => authStore.hasPermission('workspace:write'));
const canDelete = computed(() => authStore.hasPermission('workspace:delete'));

// Stats
const totalWorkspaces = computed(() => workspaces.value.length);
const totalOrganizations = computed(
  () => new Set(workspaces.value.map((w) => w.organizationId)).size,
);
const totalTenants = computed(() => tenants.value.length);

// Organization options
const orgOptions = computed(() =>
  organizations.value.map((o) => ({ label: o.name, value: o.id })),
);

// Filtered workspaces
const filteredWorkspaces = computed(() => {
  let result = workspaces.value;

  if (selectedOrgs.value.length) {
    result = result.filter((w) => selectedOrgs.value.includes(w.organizationId));
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (w) =>
        w.name.toLowerCase().includes(query) ||
        w.slug.toLowerCase().includes(query),
    );
  }

  return result;
});

// Sanitized export rows (drives TfoDataTable built-in CSV/JSON export)
const exportRows = computed(() =>
  filteredWorkspaces.value.map((w) => ({
    name: w.name,
    slug: w.slug,
    description: w.description || '',
    type: getWorkspaceType(w.name).label,
    organization: getOrgName(w.organizationId),
    createdAt: formatDateTime(w.createdAt),
    updatedAt: w.updatedAt ? formatDateTime(w.updatedAt) : '',
  })),
);

function applyFilters() {
  loadData();
}

function resetFilters() {
  searchQuery.value = '';
  selectedOrgs.value = [];
  loadData();
}

// Get organization name
function getOrgName(orgId: string): string {
  const org = organizations.value.find((o) => o.id === orgId);
  return org ? org.name : 'Unknown';
}

// Get workspace type badge
function getWorkspaceType(name: string): { label: string; color: string; bg: string } {
  const lower = name.toLowerCase();
  if (lower.includes('prod'))
    return { label: 'Production', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.1)' };
  if (lower.includes('staging') || lower.includes('stg'))
    return { label: 'Staging', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' };
  if (lower.includes('dev'))
    return { label: 'Development', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)' };
  return { label: 'Custom', color: '#6b7280', bg: 'rgba(107, 114, 128, 0.1)' };
}

// Two-line header column type (subtitle → TfoTableHeaderCell auto-render)
type WorkspaceColumn = DataTableColumns<Workspace>[number] & { subtitle?: string };

const columns = computed<WorkspaceColumn[]>(() =>
  ([
    {
      title: t('page.tenancy.workspaces.table.name', 'Workspace'),
      subtitle: t('page.tenancy.workspaces.table.nameSub', 'Workspace name & description'),
      key: 'name',
      minWidth: 250,
      sorter: (a: Workspace, b: Workspace) => a.name.localeCompare(b.name),
      render: (row: Workspace) =>
        h('div', { class: 'name-cell' }, [
          h(Icon, { icon: 'carbon:workspace', width: 20, height: 20, class: 'cell-icon' }),
          h('div', { class: 'cell-info' }, [
            h(NText, { strong: true, style: 'font-size: 14px; font-weight: 600; display: block' }, () => row.name),
            h(NText, { depth: 3, style: 'font-size: 12px; display: block; margin-top: 2px' }, () => row.description || row.slug),
          ]),
        ]),
    },
    {
      title: t('page.tenancy.workspaces.table.type', 'Type'),
      subtitle: t('page.tenancy.workspaces.table.typeSub', 'Inferred from name'),
      key: 'type',
      width: 130,
      sorter: (a: Workspace, b: Workspace) => getWorkspaceType(a.name).label.localeCompare(getWorkspaceType(b.name).label),
      render: (row: Workspace) => {
        const wsType = getWorkspaceType(row.name);
        return h(
          NTag,
          {
            size: 'small',
            bordered: false,
            style: `background: ${wsType.bg}; color: ${wsType.color}; font-weight: 600;`,
          },
          () => wsType.label,
        );
      },
    },
    {
      title: t('page.tenancy.workspaces.table.organization', 'Organization'),
      subtitle: t('page.tenancy.workspaces.table.organizationSub', 'Owning organization'),
      key: 'organizationId',
      width: 180,
      sorter: (a: Workspace, b: Workspace) => getOrgName(a.organizationId).localeCompare(getOrgName(b.organizationId)),
      render: (row: Workspace) => {
        const color = getEntityColor(row.organizationId, organizations.value);
        return h(
          NTag,
          {
            size: 'small',
            bordered: false,
            style: `background: ${color.bg}; color: ${color.color}; border: 1px solid ${color.border}; font-weight: 600;`,
          },
          () => getOrgName(row.organizationId),
        );
      },
    },
    {
      title: t('page.tenancy.workspaces.table.slug', 'Slug'),
      subtitle: t('page.tenancy.workspaces.table.slugSub', 'URL-friendly identifier'),
      key: 'slug',
      width: 150,
      sorter: (a: Workspace, b: Workspace) => a.slug.localeCompare(b.slug),
      render: (row: Workspace) => h('code', { class: 'slug-cell' }, row.slug),
    },
    {
      title: t('page.tenancy.workspaces.table.created', 'Created'),
      subtitle: t('page.tenancy.workspaces.table.createdSub', 'Creation timestamp'),
      key: 'createdAt',
      width: 170,
      sorter: (a: Workspace, b: Workspace) => (a.createdAt || '').localeCompare(b.createdAt || ''),
      render: (row: Workspace) => timeCell(row.createdAt),
    },
    createActionColumn<Workspace>(
      [
        { key: 'detail', icon: 'carbon:magnify', label: t('page.tenancy.workspaces.actions.detail', 'Detail') },
        { key: 'edit', icon: 'carbon:edit', label: t('page.tenancy.workspaces.actions.edit', 'Edit'), disabled: !canEdit.value },
        { key: 'delete', icon: 'carbon:trash-can', label: t('page.tenancy.workspaces.actions.delete', 'Delete'), danger: true, disabled: !canDelete.value },
      ],
      (key: string, row: Workspace) => {
        if (key === 'detail') openDetailPanel(row);
        else if (key === 'edit' && canEdit.value) openEditModal(row);
        else if (key === 'delete' && canDelete.value) handleDeleteWorkspace(row);
      },
      { title: t('page.tenancy.workspaces.table.actions', 'Actions') },
    ),
  ] as WorkspaceColumn[]),
);

async function loadData() {
  isLoading.value = true;
  try {
    const [wsResponse, orgsResponse, tenantsResponse, regionsResponse] = await Promise.all([
      workspacesApi.list({ limit: 100 }),
      organizationsApi.list({ limit: 100 }),
      tenantsApi.list({ limit: 100 }),
      regionsApi.list({ limit: 100 }),
    ]);
    workspaces.value = wsResponse.data || [];
    organizations.value = orgsResponse.data || [];
    tenants.value = tenantsResponse.data || [];
    regions.value = regionsResponse.data || [];
  } catch (error) {
    console.error('Failed to load data:', error);
    message.error('Failed to load data');
  } finally {
    isLoading.value = false;
  }
}

function openDetailPanel(ws: Workspace) {
  selectedDetailWorkspace.value = ws;
  showDetailPanel.value = true;
}

function handleDetailEdit(ws: Workspace) {
  showDetailPanel.value = false;
  openEditModal(ws);
}

function handleDetailDelete(ws: Workspace) {
  showDetailPanel.value = false;
  handleDeleteWorkspace(ws);
}

function openCreateModal() {
  createForm.name = '';
  createForm.slug = '';
  createForm.description = '';
  createForm.organizationId = selectedOrgs.value[0] || '';
  activeCreateTab.value = 'general';
  showCreateModal.value = true;
}

function openEditModal(ws: Workspace) {
  selectedWorkspace.value = ws;
  editForm.name = ws.name;
  editForm.slug = ws.slug;
  editForm.description = ws.description || '';
  activeEditTab.value = 'general';
  showEditModal.value = true;
}

function generateSlug() {
  if (createForm.name) {
    createForm.slug = createForm.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
}

async function handleCreateWorkspace() {
  if (!createForm.name || !createForm.organizationId) {
    message.warning(t('page.tenancy.workspaces.messages.nameRequired', 'Name and organization are required'));
    return;
  }

  isCreating.value = true;
  try {
    await workspacesApi.create(createForm);
    message.success('Workspace created successfully');
    showCreateModal.value = false;
    await loadData();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to create workspace'));
  } finally {
    isCreating.value = false;
  }
}

async function handleUpdateWorkspace() {
  if (!selectedWorkspace.value) return;

  isUpdating.value = true;
  try {
    await workspacesApi.update(selectedWorkspace.value.id, editForm);
    message.success('Workspace updated successfully');
    showEditModal.value = false;
    await loadData();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to update workspace'));
  } finally {
    isUpdating.value = false;
  }
}

async function handleDeleteWorkspace(ws: Workspace) {
  dialog.warning({
    title: 'Delete Workspace',
    content: `Are you sure you want to delete "${ws.name}"? This will affect all tenants in this workspace.`,
    positiveText: 'Delete',
    negativeText: 'Cancel',
    onPositiveClick: async () => {
      try {
        await workspacesApi.delete(ws.id);
        message.success('Workspace deleted successfully');
        await loadData();
      } catch (error) {
        console.error('Failed to delete workspace:', error);
        message.error('Failed to delete workspace');
      }
    },
  });
}

// ── Form tabs (TfoVerticalTabs) ──
type WorkspaceFormTab = 'general' | 'details';
const activeCreateTab = ref<WorkspaceFormTab>('general');
const activeEditTab = ref<WorkspaceFormTab>('general');

const workspaceFormTabs = computed(() => [
  { key: 'general', label: t('page.tenancy.workspaces.formTabs.general', 'General'), icon: 'carbon:settings' },
  { key: 'details', label: t('page.tenancy.workspaces.formTabs.details', 'Details'), icon: 'carbon:document' },
]);

const workspaceTabDescriptions = computed<Record<WorkspaceFormTab, string>>(() => ({
  general: t('page.tenancy.workspaces.formTabs.generalDesc', 'Organization, name and slug'),
  details: t('page.tenancy.workspaces.formTabs.detailsDesc', 'Description and metadata'),
}));

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="data-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.tenancy.workspaces.title', 'Workspaces')"
      icon="carbon:workspace"
      :subtitle="t('page.tenancy.workspaces.subtitle', 'Manage workspaces and their organization assignments')"
    >
      <template #actions>
        <NButton
          v-if="canCreate"
          type="primary"
          @click="openCreateModal"
        >
          <template #icon>
            <Icon icon="carbon:add" />
          </template>
          {{ t('common.addWorkspace', 'Add Workspace') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Stats Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('page.tenancy.workspaces.stats.total', 'Total Workspaces')"
        :value="String(totalWorkspaces)"
        icon="carbon:workspace"
        accent="primary"
      />
      <TfoStatCard
        :label="t('page.tenancy.workspaces.stats.organizations', 'Organizations')"
        :value="String(totalOrganizations)"
        icon="carbon:enterprise"
        accent="default"
      />
      <TfoStatCard
        :label="t('page.tenancy.workspaces.stats.tenants', 'Total Tenants')"
        :value="String(totalTenants)"
        icon="carbon:user-multiple"
        accent="success"
      />
      <TfoStatCard
        :label="t('page.tenancy.workspaces.stats.filtered', 'Filtered Results')"
        :value="String(filteredWorkspaces.length)"
        icon="carbon:filter"
        accent="info"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      :title="t('page.tenancy.workspaces.filter.title', 'Filter Workspaces')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredWorkspaces.length > 0 ? 'success' : 'error'">
          {{ filteredWorkspaces.length }} / {{ workspaces.length }}
        </TfoBadge>
        <NButton
          type="primary"
          size="small"
          @click="applyFilters"
        >
          <template #icon>
            <TfoIcon icon="carbon:checkmark" />
          </template>
          {{ t('common.apply', 'Apply') }}
        </NButton>
        <NButton
          ghost
          size="small"
          @click="resetFilters"
        >
          <template #icon>
            <TfoIcon icon="carbon:restart" />
          </template>
          {{ t('common.refresh', 'Refresh') }}
        </NButton>
        <NButtonGroup size="small">
          <NButton
            :type="viewMode === 'grid' ? 'primary' : 'default'"
            @click="viewMode = 'grid'"
          >
            <template #icon>
              <Icon icon="carbon:grid" />
            </template>
            Grid
          </NButton>
          <NButton
            :type="viewMode === 'table' ? 'primary' : 'default'"
            @click="viewMode = 'table'"
          >
            <template #icon>
              <Icon icon="carbon:list" />
            </template>
            Table
          </NButton>
          <NButton
            :type="viewMode === 'graph' ? 'primary' : 'default'"
            @click="viewMode = 'graph'"
          >
            <template #icon>
              <Icon icon="carbon:network-4" />
            </template>
            Graph
          </NButton>
        </NButtonGroup>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="search" />
            {{ t('page.tenancy.workspaces.search.placeholder', 'Search workspaces...') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('page.tenancy.workspaces.search.placeholder', 'Search workspaces...')"
            size="small"
            clearable
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="enterprise" />
            {{ t('page.tenancy.workspaces.form.organization', 'Organization') }}
          </label>
          <TfoSelect
            v-model:value="selectedOrgs"
            placeholder="All Organizations"
            multiple
            clearable
            size="small"
            :options="orgOptions"
            class="filter-select"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Grid View -->
    <div
      v-if="viewMode === 'grid'"
      class="grid-content"
    >
      <NSpin :show="isLoading">
        <div class="cards-grid">
          <div
            v-for="ws in filteredWorkspaces"
            :key="ws.id"
            class="dashboard-card"
            @click="openDetailPanel(ws)"
          >
            <div class="card-header">
              <div class="card-icon workspace-icon">
                <Icon icon="carbon:workspace" />
              </div>
              <NDropdown
                trigger="click"
                :options="[
                  { label: 'Detail', key: 'detail', icon: () => h(Icon, { icon: 'carbon:magnify' }) },
                  { label: 'Edit', key: 'edit', icon: () => h(Icon, { icon: 'carbon:edit' }), disabled: !canEdit },
                  { type: 'divider', key: 'd1' },
                  { label: 'Delete', key: 'delete', icon: () => h(Icon, { icon: 'carbon:trash-can' }), props: { class: 'delete-action' }, disabled: !canDelete },
                ]"
                @select="(key: string) => {
                  if (key === 'detail') openDetailPanel(ws);
                  else if (key === 'edit' && canEdit) openEditModal(ws);
                  else if (key === 'delete' && canDelete) handleDeleteWorkspace(ws);
                }"
              >
                <NButton
                  quaternary
                  circle
                  size="small"
                  @click.stop
                >
                  <template #icon>
                    <Icon icon="carbon:overflow-menu-vertical" />
                  </template>
                </NButton>
              </NDropdown>
            </div>
            <div class="card-content">
              <h3 class="card-title">
                {{ ws.name }}
              </h3>
              <p class="card-description">
                {{ ws.description || ws.slug }}
              </p>
            </div>
            <div class="card-meta">
              <span class="updated-at">{{ formatDateTime(ws.createdAt) }}</span>
            </div>
            <div class="card-tags">
              <TfoBadge>{{ getWorkspaceType(ws.name).label }}</TfoBadge>
              <TfoBadge variant="info">
                {{ getOrgName(ws.organizationId) }}
              </TfoBadge>
            </div>
          </div>

          <!-- Add New Card -->
          <div
            v-if="canCreate"
            class="dashboard-card new-card"
            @click="openCreateModal"
          >
            <div class="new-card-content">
              <Icon
                icon="carbon:add-large"
                class="add-icon"
              />
              <span>Add Workspace</span>
            </div>
          </div>
        </div>
        <div
          v-if="filteredWorkspaces.length === 0 && !isLoading && !canCreate"
          class="empty-state"
        >
          <Icon
            icon="carbon:workspace"
            class="empty-icon"
          />
          <p>No workspaces found</p>
        </div>
      </NSpin>
    </div>

    <!-- Graph View -->
    <div
      v-else-if="viewMode === 'graph'"
      class="graph-content"
    >
      <NSpin :show="isLoading">
        <WorkspaceNodeGraph
          :organizations="organizations"
          :workspaces="filteredWorkspaces"
          :tenants="tenants"
        />
      </NSpin>
    </div>

    <!-- Data Table -->
    <!-- datatableId: TEN30002 -->
    <TfoDataTable
      v-else
      :title="t('page.tenancy.workspaces.title', 'Workspaces')"
      icon="carbon:workspace"
      :columns="columns"
      :data="filteredWorkspaces"
      :loading="isLoading"
      :page-size="20"
      :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
      :scroll-x="1180"
      :row-key="(row: Workspace) => row.id"
      size="small"
      exportable
      export-filename="workspaces"
      :export-data="exportRows"
      show-count
      :count-label="t('page.tenancy.workspaces.title', 'Workspaces')"
    />

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('page.tenancy.workspaces.modal.createTitle', 'Create New Workspace')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :mask-closable="false"
      :segmented="{ footer: 'soft' }"
    >
      <NForm
        :model="createForm"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeCreateTab"
          :tabs="workspaceFormTabs"
          :descriptions="workspaceTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('page.tenancy.workspaces.form.organization', 'Organization')"
              required
            >
              <TfoSelect
                v-model:value="createForm.organizationId"
                :placeholder="t('page.tenancy.workspaces.form.organizationPlaceholder', 'Select organization')"
                :options="orgOptions"
              />
            </NFormItem>
            <NFormItem
              :label="t('page.tenancy.workspaces.form.name', 'Workspace Name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('page.tenancy.workspaces.form.namePlaceholder', 'e.g., Production, Staging, Development')"
                @input="generateSlug"
              />
            </NFormItem>
            <NFormItem :label="t('page.tenancy.workspaces.form.slug', 'Slug')">
              <TfoTextInput
                v-model:value="createForm.slug"
                :placeholder="t('page.tenancy.workspaces.form.slugPlaceholder', 'e.g., production')"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('page.tenancy.workspaces.form.description', 'Description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :placeholder="t('page.tenancy.workspaces.form.descriptionPlaceholder', 'Describe this workspace')"
                :rows="3"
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
            @click="showCreateModal = false"
          >
            {{ t('common.cancel', 'Cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="isCreating"
            @click="handleCreateWorkspace"
          >
            {{ t('page.tenancy.workspaces.actions.create', 'Create Workspace') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="t('page.tenancy.workspaces.modal.editTitle', 'Edit Workspace')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :mask-closable="false"
      :segmented="{ footer: 'soft' }"
    >
      <NForm
        :model="editForm"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeEditTab"
          :tabs="workspaceFormTabs"
          :descriptions="workspaceTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('page.tenancy.workspaces.form.name', 'Workspace Name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                placeholder="Workspace name"
              />
            </NFormItem>
            <NFormItem :label="t('page.tenancy.workspaces.form.slug', 'Slug')">
              <TfoTextInput
                v-model:value="editForm.slug"
                placeholder="Slug"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('page.tenancy.workspaces.form.description', 'Description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :placeholder="t('page.tenancy.workspaces.form.descriptionPlaceholder', 'Describe this workspace')"
                :rows="3"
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
            @click="showEditModal = false"
          >
            {{ t('common.cancel', 'Cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="isUpdating"
            @click="handleUpdateWorkspace"
          >
            {{ t('common.saveChanges', 'Save Changes') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Detail Panel -->
    <WorkspaceDetailPanel
      v-model:show="showDetailPanel"
      :workspace="selectedDetailWorkspace"
      :organizations="organizations"
      :regions="regions"
      :tenants="tenants"
      @edit="handleDetailEdit"
      @delete="handleDetailDelete"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/workspaces/index.scss"></style>
