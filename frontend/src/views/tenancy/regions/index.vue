<script setup lang="ts">
import { ref, onMounted, computed, reactive, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { getApiErrorMessage } from '@/utils/api-error';
import { Icon } from '@iconify/vue';
import { useMessage, useDialog, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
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
import { TfoTableTitleCell } from '@/platform';
import { regionsApi, type CreateRegionRequest } from '@/api/regions';
import { organizationsApi } from '@/api/organizations';
import { workspacesApi } from '@/api/workspaces';
import { tenantsApi } from '@/api/tenants';
import { useAuthStore } from '@/store';
import type { Region, Organization, Workspace, Tenant } from '@/types';
import { getEntityColor } from '@/utils';
import { formatDateTime } from '@/utils/format';
import { RegionNodeGraph, RegionDetailPanel } from './components';

const { t } = useI18n();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const regions = ref<Region[]>([]);
const organizations = ref<Organization[]>([]);
const workspaces = ref<Workspace[]>([]);
const tenants = ref<Tenant[]>([]);
const isLoading = ref(false);
const searchQuery = ref('');
const showCreateModal = ref(false);
const showEditModal = ref(false);
const showDetailPanel = ref(false);
const isCreating = ref(false);
const isUpdating = ref(false);
const selectedRegion = ref<Region | null>(null);
const selectedDetailRegion = ref<Region | null>(null);

// View mode: 'grid', 'table', or 'graph'
const viewMode = ref<'grid' | 'table' | 'graph'>('table');

// Forms
const createForm = reactive<CreateRegionRequest>({
  name: '',
  code: '',
  description: '',
});

const editForm = reactive({
  name: '',
  code: '',
  description: '',
});

// Permissions
const canCreate = computed(() => authStore.hasPermission('region:write'));
const canEdit = computed(() => authStore.hasPermission('region:write'));
const canDelete = computed(() => authStore.hasPermission('region:delete'));

// Stats
const totalRegions = computed(() => regions.value.length);
const totalOrganizations = computed(() => organizations.value.length);
const totalWorkspaces = computed(() => workspaces.value.length);
const totalTenants = computed(() => tenants.value.length);

// Filtered regions
const filteredRegions = computed(() => {
  if (!searchQuery.value) return regions.value;
  const query = searchQuery.value.toLowerCase();
  return regions.value.filter(
    (r) =>
      r.name.toLowerCase().includes(query) ||
      r.code.toLowerCase().includes(query)
  );
});

// Sanitized export rows (drives TfoDataTable built-in CSV/JSON export)
const exportRows = computed(() =>
  filteredRegions.value.map((r) => ({
    name: r.name,
    code: r.code,
    description: r.description || '',
    createdAt: formatDateTime(r.createdAt),
    updatedAt: r.updatedAt ? formatDateTime(r.updatedAt) : '',
  })),
);

function applyFilters() {
  loadRegions();
}

function resetFilters() {
  searchQuery.value = '';
  loadRegions();
}

// Action dropdown options (grid view)
function getActionOptions(row: Region) {
  return [
    { label: 'Detail', key: 'detail', icon: 'carbon:magnify' },
    { label: 'Edit', key: 'edit', icon: 'carbon:edit', disabled: !canEdit.value },
    { type: 'divider', key: 'd1' },
    { label: 'Delete', key: 'delete', icon: 'carbon:trash-can', props: { class: 'delete-action' }, disabled: !canDelete.value },
  ];
}

function handleActionSelect(key: string, row: Region) {
  if (key === 'detail') {
    openDetailPanel(row);
  } else if (key === 'edit' && canEdit.value) {
    openEditModal(row);
  } else if (key === 'delete' && canDelete.value) {
    handleDeleteRegion(row);
  }
}

function openDetailPanel(region: Region) {
  selectedDetailRegion.value = region;
  showDetailPanel.value = true;
}

function handleDetailEdit(region: Region) {
  showDetailPanel.value = false;
  openEditModal(region);
}

function handleDetailDelete(region: Region) {
  showDetailPanel.value = false;
  handleDeleteRegion(region);
}

// Two-line header column type (subtitle → TfoTableHeaderCell auto-render)
type RegionColumn = DataTableColumns<Region>[number] & { subtitle?: string };

const columns = computed<RegionColumn[]>(() =>
  ([
    {
      title: t('tenancy.regions.table.name', 'Region'),
      subtitle: t('tenancy.regions.table.nameSub', 'Region name & description'),
      key: 'name',
      minWidth: 250,
      sorter: (a: Region, b: Region) => a.name.localeCompare(b.name),
      defaultSortOrder: 'ascend',
      render: (row: Region) =>
        h(TfoTableTitleCell, {
          title: row.name,
          subtitle: row.description || t('common.noDescription', 'No description'),
        }),
    },
    {
      title: t('tenancy.regions.table.code', 'Code'),
      subtitle: t('tenancy.regions.table.codeSub', 'Region identifier'),
      key: 'code',
      width: 180,
      sorter: (a: Region, b: Region) => a.code.localeCompare(b.code),
      render: (row: Region) => {
        const color = getEntityColor(row.id, regions.value);
        return h(
          NTag,
          {
            size: 'small',
            round: true,
            bordered: false,
            style: `background: ${color.bg}; color: ${color.color}; border: 1px solid ${color.border}; font-weight: 600;`,
          },
          () => row.code,
        );
      },
    },
    {
      title: t('tenancy.regions.table.tags', 'Tags'),
      subtitle: t('tenancy.regions.table.tagsSub', 'Region classification'),
      key: 'tags',
      width: 120,
      align: 'center' as const,
      render: (row: Region) =>
        h('div', { class: 'tags-cell' }, [
          h(NTag, { size: 'small', round: true, bordered: false, type: 'info' }, () => 'Region'),
          row.code.includes('ap-') && h(NTag, { size: 'small', round: true, bordered: false, type: 'success' }, () => 'Asia Pacific'),
          row.code.includes('us-') && h(NTag, { size: 'small', round: true, bordered: false, type: 'warning' }, () => 'Americas'),
          row.code.includes('eu-') && h(NTag, { size: 'small', round: true, bordered: false, type: 'error' }, () => 'Europe'),
        ].filter(Boolean)),
    },
    {
      title: t('tenancy.regions.table.created', 'Created'),
      subtitle: t('tenancy.regions.table.createdSub', 'Creation timestamp'),
      key: 'createdAt',
      width: 170,
      sorter: (a: Region, b: Region) => (a.createdAt || '').localeCompare(b.createdAt || ''),
      render: (row: Region) => timeCell(row.createdAt),
    },
    createActionColumn<Region>(
      [
        { key: 'detail', icon: 'carbon:magnify', label: t('tenancy.regions.actions.detail', 'Detail') },
        { key: 'edit', icon: 'carbon:edit', label: t('tenancy.regions.actions.edit', 'Edit'), disabled: !canEdit.value },
        { key: 'delete', icon: 'carbon:trash-can', label: t('tenancy.regions.actions.delete', 'Delete'), danger: true, disabled: !canDelete.value },
      ],
      (key: string, row: Region) => {
        if (key === 'detail') openDetailPanel(row);
        else if (key === 'edit' && canEdit.value) openEditModal(row);
        else if (key === 'delete' && canDelete.value) handleDeleteRegion(row);
      },
      { title: t('tenancy.regions.table.actions', 'Actions') },
    ),
  ] as RegionColumn[]),
);

async function loadRegions() {
  isLoading.value = true;
  try {
    const [regionsResponse, orgsResponse, wsResponse, tenantsResponse] = await Promise.all([
      regionsApi.list({ limit: 100 }),
      organizationsApi.list({ limit: 100 }),
      workspacesApi.list({ limit: 500 }),
      tenantsApi.list({ limit: 500 }),
    ]);
    regions.value = regionsResponse.data || [];
    organizations.value = orgsResponse.data || [];
    workspaces.value = wsResponse.data || [];
    tenants.value = tenantsResponse.data || [];
  } catch (error) {
    console.error('Failed to load regions:', error);
    message.error('Failed to load regions');
  } finally {
    isLoading.value = false;
  }
}

function openCreateModal() {
  createForm.name = '';
  createForm.code = '';
  createForm.description = '';
  activeCreateTab.value = 'general';
  showCreateModal.value = true;
}

function openEditModal(region: Region) {
  selectedRegion.value = region;
  editForm.name = region.name;
  editForm.code = region.code;
  editForm.description = region.description || '';
  activeEditTab.value = 'general';
  showEditModal.value = true;
}

async function handleCreateRegion() {
  if (!createForm.name || !createForm.code) {
    message.warning(t('tenancy.regions.messages.nameRequired', 'Name and code are required'));
    return;
  }

  isCreating.value = true;
  try {
    await regionsApi.create(createForm);
    message.success('Region created successfully');
    showCreateModal.value = false;
    await loadRegions();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to create region'));
  } finally {
    isCreating.value = false;
  }
}

async function handleUpdateRegion() {
  if (!selectedRegion.value) return;

  isUpdating.value = true;
  try {
    await regionsApi.update(selectedRegion.value.id, editForm);
    message.success('Region updated successfully');
    showEditModal.value = false;
    await loadRegions();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, 'Failed to update region'));
  } finally {
    isUpdating.value = false;
  }
}

async function handleDeleteRegion(region: Region) {
  dialog.warning({
    title: 'Delete Region',
    content: `Are you sure you want to delete "${region.name}"? This will affect all organizations in this region.`,
    positiveText: 'Delete',
    negativeText: 'Cancel',
    onPositiveClick: async () => {
      try {
        await regionsApi.delete(region.id);
        message.success('Region deleted successfully');
        await loadRegions();
      } catch (error) {
        console.error('Failed to delete region:', error);
        message.error('Failed to delete region');
      }
    },
  });
}

// ── Form tabs (TfoVerticalTabs) ──
type RegionFormTab = 'general' | 'details';
const activeCreateTab = ref<RegionFormTab>('general');
const activeEditTab = ref<RegionFormTab>('general');

const regionFormTabs = computed(() => [
  { key: 'general', label: t('tenancy.regions.formTabs.general', 'General'), icon: 'carbon:settings' },
  { key: 'details', label: t('tenancy.regions.formTabs.details', 'Details'), icon: 'carbon:document' },
]);

const regionTabDescriptions = computed<Record<RegionFormTab, string>>(() => ({
  general: t('tenancy.regions.formTabs.generalDesc', 'Region name and code'),
  details: t('tenancy.regions.formTabs.detailsDesc', 'Description and metadata'),
}));

onMounted(() => {
  loadRegions();
});
</script>

<template>
  <div class="data-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('tenancy.regions.title', 'Regions')"
      icon="carbon:location"
      :subtitle="t('tenancy.regions.subtitle', 'Manage geographical regions and their resources')"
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
          {{ t('tenancy.regions.addRegion', 'Add Region') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Stats Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('tenancy.regions.stats.total', 'Total Regions')"
        :value="String(totalRegions)"
        icon="carbon:location"
        accent="warning"
      />
      <TfoStatCard
        :label="t('tenancy.regions.stats.organizations', 'Organizations')"
        :value="String(totalOrganizations)"
        icon="carbon:enterprise"
        accent="primary"
      />
      <TfoStatCard
        :label="t('tenancy.regions.stats.workspaces', 'Workspaces')"
        :value="String(totalWorkspaces)"
        icon="carbon:workspace"
        accent="info"
      />
      <TfoStatCard
        :label="t('tenancy.regions.stats.tenants', 'Tenants')"
        :value="String(totalTenants)"
        icon="carbon:user-multiple"
        accent="success"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      :title="t('tenancy.regions.filter.title', 'Filter Regions')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredRegions.length > 0 ? 'success' : 'error'">
          {{ filteredRegions.length }} / {{ regions.length }}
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
            {{ t('tenancy.regions.search.placeholder', 'Search regions...') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('tenancy.regions.search.placeholder', 'Search regions...')"
            size="small"
            clearable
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
            v-for="region in filteredRegions"
            :key="region.id"
            class="dashboard-card"
            @click="openDetailPanel(region)"
          >
            <div class="card-header">
              <div class="card-icon region-icon">
                <Icon icon="carbon:location" />
              </div>
              <NDropdown
                trigger="click"
                :options="getActionOptions(region).map((opt) =>
                  opt.type === 'divider'
                    ? { type: 'divider', key: opt.key }
                    : { label: opt.label, key: opt.key, icon: opt.icon ? () => h(Icon, { icon: opt.icon }) : undefined, disabled: opt.disabled }
                )"
                @select="(key: string) => handleActionSelect(key, region)"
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
                {{ region.name }}
              </h3>
              <p class="card-description">
                {{ region.description || region.code }}
              </p>
            </div>
            <div class="card-meta">
              <span class="updated-at">{{ formatDateTime(region.createdAt) }}</span>
            </div>
            <div class="card-tags">
              <TfoBadge>Region</TfoBadge>
              <TfoBadge
                v-if="region.code.includes('ap-')"
                variant="success"
              >
                Asia Pacific
              </TfoBadge>
              <TfoBadge
                v-if="region.code.includes('us-')"
                variant="warning"
              >
                Americas
              </TfoBadge>
              <TfoBadge
                v-if="region.code.includes('eu-')"
                variant="info"
              >
                Europe
              </TfoBadge>
              <TfoBadge>{{ region.code }}</TfoBadge>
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
              <span>Add Region</span>
            </div>
          </div>
        </div>
        <div
          v-if="filteredRegions.length === 0 && !isLoading && !canCreate"
          class="empty-state"
        >
          <Icon
            icon="carbon:location"
            class="empty-icon"
          />
          <p>No regions found</p>
        </div>
      </NSpin>
    </div>

    <!-- Graph View -->
    <div
      v-else-if="viewMode === 'graph'"
      class="graph-content"
    >
      <NSpin :show="isLoading">
        <RegionNodeGraph
          :regions="filteredRegions"
          :organizations="organizations"
          :workspaces="workspaces"
          :tenants="tenants"
        />
      </NSpin>
    </div>

    <!-- Table View -->
    <!-- datatableId: RET30001 -->
    <TfoDataTable
      v-else
      :title="t('tenancy.regions.title', 'Regions')"
      icon="carbon:location"
      :columns="columns"
      :data="filteredRegions"
      :loading="isLoading"
      :page-size="20"
      :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
      :scroll-x="980"
      :row-key="(row: Region) => row.id"
      size="small"
      searchable
      :search-placeholder="t('tenancy.regions.search.placeholder', 'Search regions...')"
      exportable
      export-filename="regions"
      :export-data="exportRows"
      show-count
      :count-label="t('tenancy.regions.title', 'Regions')"
    />

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('tenancy.regions.modal.createTitle', 'Create New Region')"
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
          :tabs="regionFormTabs"
          :descriptions="regionTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('tenancy.regions.form.name', 'Region Name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('tenancy.regions.form.namePlaceholder', 'e.g., Asia Pacific')"
              />
            </NFormItem>
            <NFormItem
              :label="t('tenancy.regions.form.code', 'Region Code')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.code"
                :placeholder="t('tenancy.regions.form.codePlaceholder', 'e.g., ap-southeast-3')"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('tenancy.regions.form.description', 'Description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :placeholder="t('tenancy.regions.form.descriptionPlaceholder', 'Describe this region')"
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
            @click="handleCreateRegion"
          >
            {{ t('tenancy.regions.actions.create', 'Create Region') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="t('tenancy.regions.modal.editTitle', 'Edit Region')"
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
          :tabs="regionFormTabs"
          :descriptions="regionTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('tenancy.regions.form.name', 'Region Name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                placeholder="Region name"
              />
            </NFormItem>
            <NFormItem
              :label="t('tenancy.regions.form.code', 'Region Code')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.code"
                placeholder="Region code"
              />
            </NFormItem>
          </template>

          <template #details>
            <NFormItem :label="t('tenancy.regions.form.description', 'Description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :placeholder="t('tenancy.regions.form.descriptionPlaceholder', 'Describe this region')"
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
            @click="handleUpdateRegion"
          >
            {{ t('common.saveChanges', 'Save Changes') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Detail Panel -->
    <RegionDetailPanel
      v-model:show="showDetailPanel"
      :region="selectedDetailRegion"
      :organizations="organizations"
      :workspaces="workspaces"
      :tenants="tenants"
      @edit="handleDetailEdit"
      @delete="handleDetailDelete"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/regions/index.scss"></style>
