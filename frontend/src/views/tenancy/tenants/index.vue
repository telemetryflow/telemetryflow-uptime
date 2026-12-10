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
import { tenantsApi, type CreateTenantRequest } from '@/api/tenants';
import { workspacesApi } from '@/api/workspaces';
import { useAuthStore } from '@/store';
import type { Tenant, Workspace } from '@/types';
import { formatDateTime } from '@/utils/format';
import { TenantNodeGraph, TenantDetailPanel } from './components';
import { organizationsApi } from '@/api/organizations';
import { regionsApi } from '@/api/regions';
import type { Organization, Region } from '@/types';

const { t } = useI18n();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const tenants = ref<Tenant[]>([]);
const workspaces = ref<Workspace[]>([]);
const organizations = ref<Organization[]>([]);
const regions = ref<Region[]>([]);
const isLoading = ref(false);
const searchQuery = ref('');
const selectedWorkspaces = ref<string[]>([]);
const showCreateModal = ref(false);
const showEditModal = ref(false);
const showDetailPanel = ref(false);
const isCreating = ref(false);
const isUpdating = ref(false);
const selectedTenant = ref<Tenant | null>(null);
const selectedDetailTenant = ref<Tenant | null>(null);

// View mode
const viewMode = ref<'grid' | 'table' | 'graph'>('table');

// Forms
const createForm = reactive<CreateTenantRequest>({
  name: '',
  slug: '',
  description: '',
  workspaceId: '',
});

const editForm = reactive({
  name: '',
  slug: '',
  description: '',
});

// Permissions
const canCreate = computed(() => authStore.hasPermission('tenant:write'));
const canEdit = computed(() => authStore.hasPermission('tenant:write'));
const canDelete = computed(() => authStore.hasPermission('tenant:delete'));

// Stats
const totalTenants = computed(() => tenants.value.length);
const totalWorkspaces = computed(
  () => new Set(tenants.value.map((tn) => tn.workspaceId)).size,
);
const totalOrganizations = computed(() => organizations.value.length);

// Workspace options
const workspaceOptions = computed(() =>
  workspaces.value.map((w) => ({
    label: `${w.name} (${w.slug})`,
    value: w.id,
  })),
);

// Get workspace name
function getWorkspaceName(wsId: string): string {
  const ws = workspaces.value.find((w) => w.id === wsId);
  return ws ? ws.name : 'Unknown';
}

// Filtered tenants
const filteredTenants = computed(() => {
  let result = tenants.value;

  if (selectedWorkspaces.value.length) {
    result = result.filter((tn) => selectedWorkspaces.value.includes(tn.workspaceId));
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (tn) =>
        tn.name.toLowerCase().includes(query) ||
        tn.slug.toLowerCase().includes(query),
    );
  }

  return result;
});

// Sanitized export rows (drives TfoDataTable built-in CSV/JSON export)
const exportRows = computed(() =>
  filteredTenants.value.map((tn) => ({
    name: tn.name,
    slug: tn.slug,
    description: tn.description || '',
    workspace: getWorkspaceName(tn.workspaceId),
    createdAt: formatDateTime(tn.createdAt),
    updatedAt: tn.updatedAt ? formatDateTime(tn.updatedAt) : '',
  })),
);

function applyFilters() {
  loadData();
}

function resetFilters() {
  searchQuery.value = '';
  selectedWorkspaces.value = [];
  loadData();
}

// Two-line header column type (subtitle → TfoTableHeaderCell auto-render)
type TenantColumn = DataTableColumns<Tenant>[number] & { subtitle?: string };

const columns = computed<TenantColumn[]>(() =>
  ([
    {
      title: t('page.tenancy.tenants.table.name', 'Tenant'),
      subtitle: t('page.tenancy.tenants.table.nameSub', 'Tenant name & description'),
      key: 'name',
      minWidth: 250,
      sorter: (a: Tenant, b: Tenant) => a.name.localeCompare(b.name),
      render: (row: Tenant) =>
        h('div', { class: 'name-cell' }, [
          h(Icon, { icon: 'carbon:user-multiple', width: 20, height: 20, class: 'cell-icon' }),
          h('div', { class: 'cell-info' }, [
            h(NText, { strong: true, style: 'font-size: 14px; font-weight: 600; display: block' }, () => row.name),
            h(NText, { depth: 3, style: 'font-size: 12px; display: block; margin-top: 2px' }, () => row.description || row.slug),
          ]),
        ]),
    },
    {
      title: t('page.tenancy.tenants.table.workspace', 'Workspace'),
      subtitle: t('page.tenancy.tenants.table.workspaceSub', 'Assigned workspace'),
      key: 'workspaceId',
      width: 180,
      sorter: (a: Tenant, b: Tenant) => getWorkspaceName(a.workspaceId).localeCompare(getWorkspaceName(b.workspaceId)),
      render: (row: Tenant) =>
        h(
          NTag,
          {
            size: 'small',
            bordered: false,
            style: 'background: rgba(16, 185, 129, 0.1); color: #10b981; font-weight: 600;',
          },
          () => getWorkspaceName(row.workspaceId),
        ),
    },
    {
      title: t('page.tenancy.tenants.table.slug', 'Slug'),
      subtitle: t('page.tenancy.tenants.table.slugSub', 'URL-friendly identifier'),
      key: 'slug',
      width: 150,
      sorter: (a: Tenant, b: Tenant) => a.slug.localeCompare(b.slug),
      render: (row: Tenant) => h('code', { class: 'slug-cell' }, row.slug),
    },
    {
      title: t('page.tenancy.tenants.table.created', 'Created'),
      subtitle: t('page.tenancy.tenants.table.createdSub', 'Creation timestamp'),
      key: 'createdAt',
      width: 170,
      sorter: (a: Tenant, b: Tenant) => (a.createdAt || '').localeCompare(b.createdAt || ''),
      render: (row: Tenant) => timeCell(row.createdAt),
    },
    createActionColumn<Tenant>(
      [
        { key: 'detail', icon: 'carbon:magnify', label: t('page.tenancy.tenants.actions.detail', 'Detail') },
        { key: 'edit', icon: 'carbon:edit', label: t('page.tenancy.tenants.actions.edit', 'Edit'), disabled: !canEdit.value },
        { key: 'delete', icon: 'carbon:trash-can', label: t('page.tenancy.tenants.actions.delete', 'Delete'), danger: true, disabled: !canDelete.value },
      ],
      (key: string, row: Tenant) => {
        if (key === 'detail') openDetailPanel(row);
        else if (key === 'edit' && canEdit.value) openEditModal(row);
        else if (key === 'delete' && canDelete.value) handleDeleteTenant(row);
      },
      { title: t('page.tenancy.tenants.table.actions', 'Actions') },
    ),
  ] as TenantColumn[]),
);

async function loadData() {
  isLoading.value = true;
  try {
    const [tenantsResponse, wsResponse, orgsResponse, regionsResponse] = await Promise.all([
      tenantsApi.list({ limit: 100 }),
      workspacesApi.list({ limit: 100 }),
      organizationsApi.list({ limit: 100 }),
      regionsApi.list({ limit: 100 }),
    ]);
    tenants.value = tenantsResponse.data || [];
    workspaces.value = wsResponse.data || [];
    organizations.value = orgsResponse.data || [];
    regions.value = regionsResponse.data || [];
  } catch (error) {
    console.error('Failed to load data:', error);
    message.error('Failed to load data');
  } finally {
    isLoading.value = false;
  }
}

function openDetailPanel(tenant: Tenant) {
  selectedDetailTenant.value = tenant;
  showDetailPanel.value = true;
}

function handleDetailEdit(tenant: Tenant) {
  showDetailPanel.value = false;
  openEditModal(tenant);
}

function handleDetailDelete(tenant: Tenant) {
  showDetailPanel.value = false;
  handleDeleteTenant(tenant);
}

function openCreateModal() {
  createForm.name = '';
  createForm.slug = '';
  createForm.description = '';
  createForm.workspaceId = selectedWorkspaces.value[0] || '';
  activeCreateTab.value = 'general';
  showCreateModal.value = true;
}

function openEditModal(tenant: Tenant) {
  selectedTenant.value = tenant;
  editForm.name = tenant.name;
  editForm.slug = tenant.slug;
  editForm.description = tenant.description || '';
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

async function handleCreateTenant() {
  if (!createForm.name || !createForm.workspaceId) {
    message.warning(t('page.tenancy.tenants.messages.nameRequired', 'Name and workspace are required'));
    return;
  }

  isCreating.value = true;
  try {
    await tenantsApi.create(createForm);
    message.success('Tenant created successfully');
    showCreateModal.value = false;
    await loadData();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to create tenant'));
  } finally {
    isCreating.value = false;
  }
}

async function handleUpdateTenant() {
  if (!selectedTenant.value) return;

  isUpdating.value = true;
  try {
    await tenantsApi.update(selectedTenant.value.id, editForm);
    message.success('Tenant updated successfully');
    showEditModal.value = false;
    await loadData();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to update tenant'));
  } finally {
    isUpdating.value = false;
  }
}

async function handleDeleteTenant(tenant: Tenant) {
  dialog.warning({
    title: 'Delete Tenant',
    content: `Are you sure you want to delete "${tenant.name}"? This action cannot be undone and will remove all data associated with this tenant.`,
    positiveText: 'Delete',
    negativeText: 'Cancel',
    onPositiveClick: async () => {
      try {
        await tenantsApi.delete(tenant.id);
        message.success('Tenant deleted successfully');
        await loadData();
      } catch (error) {
        console.error('Failed to delete tenant:', error);
        message.error('Failed to delete tenant');
      }
    },
  });
}

// ── Form tabs (TfoVerticalTabs) ──
type TenantFormTab = 'general' | 'details';
const activeCreateTab = ref<TenantFormTab>('general');
const activeEditTab = ref<TenantFormTab>('general');

const tenantFormTabs = computed(() => [
  { key: 'general', label: t('page.tenancy.tenants.formTabs.general', 'General'), icon: 'carbon:settings' },
  { key: 'details', label: t('page.tenancy.tenants.formTabs.details', 'Details'), icon: 'carbon:document' },
]);

const tenantTabDescriptions = computed<Record<TenantFormTab, string>>(() => ({
  general: t('page.tenancy.tenants.formTabs.generalDesc', 'Workspace, name and slug'),
  details: t('page.tenancy.tenants.formTabs.detailsDesc', 'Description and metadata'),
}));

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="data-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.tenancy.tenants.title', 'Tenants')"
      icon="carbon:user-multiple"
      :subtitle="t('page.tenancy.tenants.subtitle', 'Manage tenants and their workspace assignments')"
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
          {{ t('common.addTenant', 'Add Tenant') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Stats Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('page.tenancy.tenants.stats.total', 'Total Tenants')"
        :value="String(totalTenants)"
        icon="carbon:user-multiple"
        accent="success"
      />
      <TfoStatCard
        :label="t('page.tenancy.tenants.stats.workspaces', 'Workspaces Used')"
        :value="String(totalWorkspaces)"
        icon="carbon:workspace"
        accent="primary"
      />
      <TfoStatCard
        :label="t('page.tenancy.tenants.stats.organizations', 'Organizations')"
        :value="String(totalOrganizations)"
        icon="carbon:enterprise"
        accent="warning"
      />
      <TfoStatCard
        :label="t('page.tenancy.tenants.stats.filtered', 'Filtered Results')"
        :value="String(filteredTenants.length)"
        icon="carbon:filter"
        accent="info"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      :title="t('page.tenancy.tenants.filter.title', 'Filter Tenants')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredTenants.length > 0 ? 'success' : 'error'">
          {{ filteredTenants.length }} / {{ tenants.length }}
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
            {{ t('page.tenancy.tenants.search.placeholder', 'Search tenants...') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('page.tenancy.tenants.search.placeholder', 'Search tenants...')"
            size="small"
            clearable
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="workspace" />
            {{ t('page.tenancy.tenants.form.workspace', 'Workspace') }}
          </label>
          <TfoSelect
            v-model:value="selectedWorkspaces"
            placeholder="All Workspaces"
            multiple
            clearable
            size="small"
            :options="workspaceOptions"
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
            v-for="tenant in filteredTenants"
            :key="tenant.id"
            class="dashboard-card"
            @click="openDetailPanel(tenant)"
          >
            <div class="card-header">
              <div class="card-icon tenant-icon">
                <Icon icon="carbon:user-multiple" />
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
                  if (key === 'detail') openDetailPanel(tenant);
                  else if (key === 'edit' && canEdit) openEditModal(tenant);
                  else if (key === 'delete' && canDelete) handleDeleteTenant(tenant);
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
                {{ tenant.name }}
              </h3>
              <p class="card-description">
                {{ tenant.description || tenant.slug }}
              </p>
            </div>
            <div class="card-meta">
              <span class="updated-at">{{ formatDateTime(tenant.createdAt) }}</span>
            </div>
            <div class="card-tags">
              <TfoBadge>{{ getWorkspaceName(tenant.workspaceId) }}</TfoBadge>
              <TfoBadge variant="info">
                {{ tenant.slug }}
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
              <span>Add Tenant</span>
            </div>
          </div>
        </div>
        <div
          v-if="filteredTenants.length === 0 && !isLoading && !canCreate"
          class="empty-state"
        >
          <Icon
            icon="carbon:user-multiple"
            class="empty-icon"
          />
          <p>No tenants found</p>
        </div>
      </NSpin>
    </div>

    <!-- Graph View -->
    <div
      v-else-if="viewMode === 'graph'"
      class="graph-content"
    >
      <NSpin :show="isLoading">
        <TenantNodeGraph
          :workspaces="workspaces"
          :tenants="filteredTenants"
        />
      </NSpin>
    </div>

    <!-- Data Table -->
    <!-- datatableId: TEN30003 -->
    <TfoDataTable
      v-else
      :title="t('page.tenancy.tenants.title', 'Tenants')"
      icon="carbon:user-multiple"
      :columns="columns"
      :data="filteredTenants"
      :loading="isLoading"
      :page-size="20"
      :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
      :scroll-x="1080"
      :row-key="(row: Tenant) => row.id"
      size="small"
      exportable
      export-filename="tenants"
      :export-data="exportRows"
      show-count
      :count-label="t('page.tenancy.tenants.title', 'Tenants')"
    />

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('page.tenancy.tenants.modal.createTitle', 'Create New Tenant')"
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
          :tabs="tenantFormTabs"
          :descriptions="tenantTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('page.tenancy.tenants.form.workspace', 'Workspace')"
              required
            >
              <TfoSelect
                v-model:value="createForm.workspaceId"
                :placeholder="t('page.tenancy.tenants.form.workspacePlaceholder', 'Select workspace')"
                :options="workspaceOptions"
              />
            </NFormItem>
            <NFormItem
              :label="t('page.tenancy.tenants.form.name', 'Tenant Name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('page.tenancy.tenants.form.namePlaceholder', 'e.g., Acme Corp, Customer X')"
                @input="generateSlug"
              />
            </NFormItem>
            <NFormItem :label="t('page.tenancy.tenants.form.slug', 'Slug')">
              <TfoTextInput
                v-model:value="createForm.slug"
                :placeholder="t('page.tenancy.tenants.form.slugPlaceholder', 'e.g., acme-corp')"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('page.tenancy.tenants.form.description', 'Description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :placeholder="t('page.tenancy.tenants.form.descriptionPlaceholder', 'Describe this tenant')"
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
            @click="handleCreateTenant"
          >
            {{ t('page.tenancy.tenants.actions.create', 'Create Tenant') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="t('page.tenancy.tenants.modal.editTitle', 'Edit Tenant')"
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
          :tabs="tenantFormTabs"
          :descriptions="tenantTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('page.tenancy.tenants.form.name', 'Tenant Name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                placeholder="Tenant name"
              />
            </NFormItem>
            <NFormItem :label="t('page.tenancy.tenants.form.slug', 'Slug')">
              <TfoTextInput
                v-model:value="editForm.slug"
                placeholder="Slug"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('page.tenancy.tenants.form.description', 'Description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :placeholder="t('page.tenancy.tenants.form.descriptionPlaceholder', 'Describe this tenant')"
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
            @click="handleUpdateTenant"
          >
            {{ t('common.saveChanges', 'Save Changes') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Detail Panel -->
    <TenantDetailPanel
      v-model:show="showDetailPanel"
      :tenant="selectedDetailTenant"
      :workspaces="workspaces"
      :organizations="organizations"
      :regions="regions"
      @edit="handleDetailEdit"
      @delete="handleDetailDelete"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/tenants/index.scss"></style>
