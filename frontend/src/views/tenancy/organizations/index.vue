<script setup lang="ts">
import { ref, onMounted, computed, reactive, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import { getApiErrorMessage } from '@/utils/api-error';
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
import { useStatPanelsFromRegistry } from '@/composables/useStatPanelsFromRegistry';
import { organizationsApi, type CreateOrganizationRequest } from '@/api/organizations';
import { workspacesApi } from '@/api/workspaces';
import { regionsApi } from '@/api/regions';
import { useAuthStore } from '@/store';
import type { Organization, Region, Workspace } from '@/types';
import { getEntityColor } from '@/utils';
import { formatDateTime } from '@/utils/format';
import { OrganizationNodeGraph, OrganizationDetailPanel } from './components';
import { tenantsApi } from '@/api/tenants';
import type { Tenant } from '@/types';

const { t } = useI18n();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const organizations = ref<Organization[]>([]);
const workspaces = ref<Workspace[]>([]);
const regions = ref<Region[]>([]);
const tenants = ref<Tenant[]>([]);
const isLoading = ref(false);
const searchQuery = ref('');
const selectedRegions = ref<string[]>([]);
const showCreateModal = ref(false);
const showEditModal = ref(false);
const showDetailPanel = ref(false);
const isCreating = ref(false);
const isUpdating = ref(false);
const selectedOrg = ref<Organization | null>(null);
const selectedDetailOrg = ref<Organization | null>(null);

// View mode
const viewMode = ref<'grid' | 'table' | 'graph'>('table');

// Forms
const createForm = reactive<CreateOrganizationRequest>({
  name: '',
  slug: '',
  description: '',
  regionId: '',
});

const editForm = reactive({
  name: '',
  slug: '',
  description: '',
});

// Permissions
const canCreate = computed(() => authStore.hasPermission('organization:write'));
const canEdit = computed(() => authStore.hasPermission('organization:write'));
const canDelete = computed(() => authStore.hasPermission('organization:delete'));

// Stats
const totalOrganizations = computed(() => organizations.value.length);
const totalWorkspaces = computed(() => workspaces.value.length);
const totalTenants = computed(() => tenants.value.length);
const totalRegions = computed(() => new Set(organizations.value.map((o) => o.regionId)).size);

// Stat panels from registry (TEN20001-TEN20004)
const statCards = useStatPanelsFromRegistry(
  ['TEN20001', 'TEN20002', 'TEN20003', 'TEN20004'],
  {
    TEN20001: totalOrganizations,
    TEN20002: totalWorkspaces,
    TEN20003: totalTenants,
    TEN20004: totalRegions,
  },
  undefined,
  { sizeOverride: 'default' },
);

// Region options
const regionOptions = computed(() =>
  regions.value.map((r) => ({ label: `${r.name} (${r.code})`, value: r.id })),
);

// Filtered organizations
const filteredOrganizations = computed(() => {
  let result = organizations.value;

  if (selectedRegions.value.length) {
    result = result.filter((o) => !!o.regionId && selectedRegions.value.includes(o.regionId));
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (o) =>
        o.name.toLowerCase().includes(query) ||
        o.slug.toLowerCase().includes(query),
    );
  }

  return result;
});

// Sanitized export rows (drives TfoDataTable built-in CSV/JSON export)
const exportRows = computed(() =>
  filteredOrganizations.value.map((o) => ({
    name: o.name,
    slug: o.slug,
    description: o.description || '',
    region: getRegionName(o.regionId),
    createdAt: formatDateTime(o.createdAt),
    updatedAt: o.updatedAt ? formatDateTime(o.updatedAt) : '',
  })),
);

function applyFilters() {
  loadData();
}

function resetFilters() {
  searchQuery.value = '';
  selectedRegions.value = [];
  loadData();
}

// Get region name
function getRegionName(regionId: string | undefined): string {
  if (!regionId) return 'No Region';
  const region = regions.value.find((r) => r.id === regionId);
  return region ? region.name : 'Unknown';
}

// Two-line header column type (subtitle → TfoTableHeaderCell auto-render)
type OrgColumn = DataTableColumns<Organization>[number] & { subtitle?: string };

const columns = computed<OrgColumn[]>(() =>
  ([
    {
      title: t('tenancy.orgs.table.name', 'Organization'),
      subtitle: t('tenancy.orgs.table.nameSub', 'Organization name & description'),
      key: 'name',
      minWidth: 250,
      sorter: (a: Organization, b: Organization) => a.name.localeCompare(b.name),
      render: (row: Organization) =>
        h('div', { class: 'name-cell' }, [
          h(TfoIcon, { icon: 'enterprise', size: 20, class: 'cell-icon' }),
          h('div', { class: 'cell-info' }, [
            h(NText, { strong: true, style: 'font-size: 14px; font-weight: 600; display: block' }, () => row.name),
            h(NText, { depth: 3, style: 'font-size: 12px; display: block; margin-top: 2px' }, () => row.description || row.slug),
          ]),
        ]),
    },
    {
      title: t('tenancy.orgs.table.region', 'Region'),
      subtitle: t('tenancy.orgs.table.regionSub', 'Assigned region'),
      key: 'regionId',
      width: 160,
      sorter: (a: Organization, b: Organization) => getRegionName(a.regionId).localeCompare(getRegionName(b.regionId)),
      render: (row: Organization) => {
        const color = getEntityColor(row.regionId || '', regions.value);
        return h(
          NTag,
          {
            size: 'small',
            bordered: false,
            style: `background: ${color.bg}; color: ${color.color}; border: 1px solid ${color.border}; font-weight: 600;`,
          },
          () => getRegionName(row.regionId),
        );
      },
    },
    {
      title: t('tenancy.orgs.table.slug', 'Slug'),
      subtitle: t('tenancy.orgs.table.slugSub', 'URL-friendly identifier'),
      key: 'slug',
      width: 180,
      sorter: (a: Organization, b: Organization) => a.slug.localeCompare(b.slug),
      render: (row: Organization) => h('code', { class: 'slug-cell' }, row.slug),
    },
    {
      title: t('tenancy.orgs.table.created', 'Created'),
      subtitle: t('tenancy.orgs.table.createdSub', 'Creation timestamp'),
      key: 'createdAt',
      width: 170,
      sorter: (a: Organization, b: Organization) => (a.createdAt || '').localeCompare(b.createdAt || ''),
      render: (row: Organization) => timeCell(row.createdAt),
    },
    createActionColumn<Organization>(
      [
        { key: 'detail', icon: 'carbon:magnify', label: t('tenancy.orgs.actions.detail', 'Detail') },
        { key: 'edit', icon: 'carbon:edit', label: t('tenancy.orgs.actions.edit', 'Edit'), disabled: !canEdit.value },
        { key: 'delete', icon: 'carbon:trash-can', label: t('tenancy.orgs.actions.delete', 'Delete'), danger: true, disabled: !canDelete.value },
      ],
      (key: string, row: Organization) => {
        if (key === 'detail') openDetailPanel(row);
        else if (key === 'edit' && canEdit.value) openEditModal(row);
        else if (key === 'delete' && canDelete.value) handleDeleteOrg(row);
      },
      { title: t('tenancy.orgs.table.actions', 'Actions') },
    ),
  ] as OrgColumn[]),
);

async function loadData() {
  isLoading.value = true;
  try {
    const [orgsResponse, wsResponse, regionsResponse, tenantsResponse] = await Promise.all([
      organizationsApi.list({ limit: 100 }),
      workspacesApi.list({ limit: 100 }),
      regionsApi.list({ limit: 100 }),
      tenantsApi.list({ limit: 100 }),
    ]);
    organizations.value = orgsResponse.data || [];
    workspaces.value = wsResponse.data || [];
    regions.value = regionsResponse.data || [];
    tenants.value = tenantsResponse.data || [];
  } catch (error) {
    console.error('Failed to load data:', error);
    message.error('Failed to load data');
  } finally {
    isLoading.value = false;
  }
}

function openDetailPanel(org: Organization) {
  selectedDetailOrg.value = org;
  showDetailPanel.value = true;
}

function handleDetailEdit(org: Organization) {
  showDetailPanel.value = false;
  openEditModal(org);
}

function handleDetailDelete(org: Organization) {
  showDetailPanel.value = false;
  handleDeleteOrg(org);
}

function openCreateModal() {
  createForm.name = '';
  createForm.slug = '';
  createForm.description = '';
  createForm.regionId = selectedRegions.value[0] || '';
  activeCreateTab.value = 'general';
  showCreateModal.value = true;
}

function openEditModal(org: Organization) {
  selectedOrg.value = org;
  editForm.name = org.name;
  editForm.slug = org.slug;
  editForm.description = org.description || '';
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

async function handleCreateOrg() {
  if (!createForm.name || !createForm.regionId) {
    message.warning(t('tenancy.orgs.messages.nameRequired', 'Name and region are required'));
    return;
  }

  isCreating.value = true;
  try {
    await organizationsApi.create(createForm);
    message.success('Organization created successfully');
    showCreateModal.value = false;
    await loadData();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to create organization'));
  } finally {
    isCreating.value = false;
  }
}

async function handleUpdateOrg() {
  if (!selectedOrg.value) return;

  isUpdating.value = true;
  try {
    await organizationsApi.update(selectedOrg.value.id, editForm);
    message.success('Organization updated successfully');
    showEditModal.value = false;
    await loadData();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to update organization'));
  } finally {
    isUpdating.value = false;
  }
}

async function handleDeleteOrg(org: Organization) {
  dialog.warning({
    title: 'Delete Organization',
    content: `Are you sure you want to delete "${org.name}"? This will affect all workspaces and tenants in this organization.`,
    positiveText: 'Delete',
    negativeText: 'Cancel',
    onPositiveClick: async () => {
      try {
        await organizationsApi.delete(org.id);
        message.success('Organization deleted successfully');
        await loadData();
      } catch (error) {
        console.error('Failed to delete organization:', error);
        message.error('Failed to delete organization');
      }
    },
  });
}

// ── Form tabs (TfoVerticalTabs) ──
type OrgFormTab = 'general' | 'details';
const activeCreateTab = ref<OrgFormTab>('general');
const activeEditTab = ref<OrgFormTab>('general');

const orgFormTabs = computed(() => [
  { key: 'general', label: t('tenancy.orgs.formTabs.general', 'General'), icon: 'carbon:settings' },
  { key: 'details', label: t('tenancy.orgs.formTabs.details', 'Details'), icon: 'carbon:document' },
]);

const orgTabDescriptions = computed<Record<OrgFormTab, string>>(() => ({
  general: t('tenancy.orgs.formTabs.generalDesc', 'Region, name and slug'),
  details: t('tenancy.orgs.formTabs.detailsDesc', 'Description and metadata'),
}));

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('tenancy.orgs.title', 'Organizations')"
      icon="carbon:enterprise"
      :subtitle="t('tenancy.orgs.subtitle', 'Manage organizations and their configurations')"
    >
      <template #actions>
        <NButton
          v-if="canCreate"
          type="primary"
          @click="openCreateModal"
        >
          <template #icon>
            <TfoIcon icon="add" />
          </template>
          {{ t('tenancy.orgs.addOrganization', 'Add Organization') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Stats Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="String(stat.value)"
        :icon="stat.icon"
        :accent="stat.accent"
        :value-color="stat.valueColor"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      :title="t('tenancy.orgs.filter.title', 'Filter Organizations')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredOrganizations.length > 0 ? 'success' : 'error'">
          {{ filteredOrganizations.length }} / {{ organizations.length }}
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
              <TfoIcon icon="grid" />
            </template>
            Grid
          </NButton>
          <NButton
            :type="viewMode === 'table' ? 'primary' : 'default'"
            @click="viewMode = 'table'"
          >
            <template #icon>
              <TfoIcon icon="list" />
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
            {{ t('tenancy.orgs.search.placeholder', 'Search organizations...') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('tenancy.orgs.search.placeholder', 'Search organizations...')"
            size="small"
            clearable
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="enterprise" />
            {{ t('tenancy.orgs.form.region', 'Region') }}
          </label>
          <TfoSelect
            v-model:value="selectedRegions"
            placeholder="All Regions"
            multiple
            clearable
            size="small"
            :options="regionOptions"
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
            v-for="org in filteredOrganizations"
            :key="org.id"
            class="dashboard-card"
            @click="openDetailPanel(org)"
          >
            <div class="card-header">
              <div class="card-icon">
                <TfoIcon icon="enterprise" />
              </div>
              <NDropdown
                trigger="click"
                :options="[
                  { label: 'Detail', key: 'detail', icon: () => h(Icon, { icon: 'carbon:magnify' }) },
                  { label: 'Edit', key: 'edit', icon: () => h(TfoIcon, { icon: 'edit' }), disabled: !canEdit },
                  { type: 'divider', key: 'd1' },
                  { label: 'Delete', key: 'delete', icon: () => h(Icon, { icon: 'carbon:trash-can' }), props: { class: 'delete-action' }, disabled: !canDelete },
                ]"
                @select="(key: string) => {
                  if (key === 'detail') openDetailPanel(org);
                  else if (key === 'edit' && canEdit) openEditModal(org);
                  else if (key === 'delete' && canDelete) handleDeleteOrg(org);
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
                {{ org.name }}
              </h3>
              <p class="card-description">
                {{ org.description || org.slug }}
              </p>
            </div>
            <div class="card-meta">
              <span class="updated-at">{{ formatDateTime(org.createdAt) }}</span>
            </div>
            <div class="card-tags">
              <TfoBadge>{{ getRegionName(org.regionId) }}</TfoBadge>
              <TfoBadge variant="info">
                {{ org.slug }}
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
              <TfoIcon
                icon="add-large"
                class="add-icon"
              />
              <span>Add Organization</span>
            </div>
          </div>
        </div>
        <div
          v-if="filteredOrganizations.length === 0 && !isLoading && !canCreate"
          class="empty-state"
        >
          <TfoIcon
            icon="enterprise"
            class="empty-icon"
          />
          <p>No organizations found</p>
        </div>
      </NSpin>
    </div>

    <!-- Graph View -->
    <div
      v-else-if="viewMode === 'graph'"
      class="graph-content"
    >
      <NSpin :show="isLoading">
        <OrganizationNodeGraph
          :organizations="filteredOrganizations"
          :workspaces="workspaces"
        />
      </NSpin>
    </div>

    <!-- Data Table -->
    <!-- datatableId: TEN30001 -->
    <TfoDataTable
      v-else
      :title="t('tenancy.orgs.title', 'Organizations')"
      icon="carbon:enterprise"
      :columns="columns"
      :data="filteredOrganizations"
      :loading="isLoading"
      :page-size="20"
      :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
      :scroll-x="1080"
      :row-key="(row: Organization) => row.id"
      size="small"
      exportable
      export-filename="organizations"
      :export-data="exportRows"
      show-count
      :count-label="t('tenancy.orgs.title', 'Organizations')"
    />

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('tenancy.orgs.modal.createTitle', 'Create New Organization')"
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
          :tabs="orgFormTabs"
          :descriptions="orgTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('tenancy.orgs.form.region', 'Region')"
              required
            >
              <TfoSelect
                v-model:value="createForm.regionId"
                :placeholder="t('tenancy.orgs.form.regionPlaceholder', 'Select region')"
                :options="regionOptions"
              />
            </NFormItem>
            <NFormItem
              :label="t('tenancy.orgs.form.name', 'Organization Name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('tenancy.orgs.form.namePlaceholder', 'e.g., Acme Corporation')"
                @input="generateSlug"
              />
            </NFormItem>
            <NFormItem :label="t('tenancy.orgs.form.slug', 'Slug')">
              <TfoTextInput
                v-model:value="createForm.slug"
                :placeholder="t('tenancy.orgs.form.slugPlaceholder', 'e.g., acme-corporation')"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('tenancy.orgs.form.description', 'Description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :placeholder="t('tenancy.orgs.form.descriptionPlaceholder', 'Describe this organization')"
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
            @click="handleCreateOrg"
          >
            {{ t('tenancy.orgs.actions.create', 'Create Organization') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="t('tenancy.orgs.modal.editTitle', 'Edit Organization')"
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
          :tabs="orgFormTabs"
          :descriptions="orgTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('tenancy.orgs.form.name', 'Organization Name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                placeholder="Organization name"
              />
            </NFormItem>
            <NFormItem :label="t('tenancy.orgs.form.slug', 'Slug')">
              <TfoTextInput
                v-model:value="editForm.slug"
                placeholder="Slug"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('tenancy.orgs.form.description', 'Description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :placeholder="t('tenancy.orgs.form.descriptionPlaceholder', 'Describe this organization')"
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
            @click="handleUpdateOrg"
          >
            {{ t('common.saveChanges', 'Save Changes') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Detail Panel -->
    <OrganizationDetailPanel
      v-model:show="showDetailPanel"
      :organization="selectedDetailOrg"
      :regions="regions"
      :workspaces="workspaces"
      :tenants="tenants"
      @edit="handleDetailEdit"
      @delete="handleDetailDelete"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/organizations/index.scss"></style>
