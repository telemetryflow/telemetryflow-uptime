<script setup lang="ts">
/**
 * Kubernetes Cluster Registration & Management
 *
 * - Lists all registered clusters (real: GET /api/v2/monitoring/kubernetes/clusters)
 * - Register new cluster via modal form
 *   · Optional API Key binding at registration — agent uses bound key for auth
 * - Bind / Rebind / Unbind API Key via PATCH /clusters/:id/bind-api-key
 * - View cluster details in a right-side drawer (TfoDetailPanel)
 * - Copy cluster ID to clipboard
 * - Deregister cluster with confirmation
 *
 * Agent Auth Format:
 *   x-telemetryflow-key-id: <tfk_...>
 *   x-telemetryflow-key-secret: <tfs_...>
 *   x-telemetryflow-encryption-key: <encryptKey>
 *
 * Or Basic auth:  Authorization: Basic base64(<tfk_...>:<tfs_...>)
 *
 * Thin orchestrator: all state / fetch / filters / columns / handlers live in
 * useClustersData(); the detail drawer lives in clusters-components/.
 */

import { computed, ref } from "vue";
import type { EChartsOption } from "echarts";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoSelect, TfoChartPanel, TfoSectionCard } from "@/platform";
import { storeToRefs } from "pinia";
import { useAppStore, useKubernetesStore } from "@/store";
import {
  NButton,
  NTag,
  NInput,
  NModal,
  NForm,
  NFormItem,
  NAlert,
  NDivider,
  NScrollbar,
} from "naive-ui";
import { brandDefaults } from "@/config";
import { useClustersData } from "./useClustersData";
import { ClusterDetailDrawer } from "./clusters-components";
import K8sFilterSection from "./shared/K8sFilterSection.vue";

const {
  // data
  loading,
  filterStatus,
  filteredClusters,
  fetchClusters,
  resetFilters,
  // counts
  totalCount,
  healthyCount,
  degradedCount,
  pendingCount,
  // options
  providerFormOptions,
  statusFilterOptions,
  apiKeyOptions,
  apiKeysLoading,
  // columns
  columns,
  // register modal
  showRegisterModal,
  registerLoading,
  newClusterId,
  registerActiveTab,
  registerFormTabs,
  registerTabDescriptions,
  formRef,
  registerForm,
  handleOpenRegister,
  handleCloseModal,
  handleRegister,
  // edit modal
  showEditModal,
  editLoading,
  editTarget,
  editActiveTab,
  editFormRef,
  editForm,
  handleCloseEdit,
  handleEdit,
  // bind modal
  showBindModal,
  bindTarget,
  bindApiKeyId,
  bindLoading,
  handleCloseBind,
  handleBind,
  // detail drawer
  showDetailDrawer,
  selectedCluster,
  // shared helpers
  getProviderIcon,
  getStatusConfig,
  getProviderLabel,
  keyHint,
  handleCopyId,
} = useClustersData();
const { t } = useI18n();

// ── Trends (real cluster CPU / memory utilization series from the store) ──────
const appStore = useAppStore();
const k8sStore = useKubernetesStore();
const { clusterCpuUtilization, clusterMemoryUtilization } = storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

// Flat fallback across the global time range so the canvas is never blank.
function flatSeries(): [number, number][] {
  const { start, end } = appStore.globalTimeRange;
  const n = 12;
  const step = (end - start) / (n - 1);
  return Array.from({ length: n }, (_, i) => [Math.round(start + step * i), 0]);
}

function utilOption(
  series: Array<{ name: string; data: [number, number][] }>,
  color: string,
): EChartsOption {
  // NOTE: do NOT set `grid`, `legend`, `tooltip`, or `dataZoom` here. TfoChart
  // supplies the TFO standard — grid.bottom reserving room, a bottom-anchored
  // zoom slider, and a bottom legend below the x-axis — and those defaults are
  // merged BEFORE this option, so any grid/legend we set would override them and
  // make the slider + legend overlap the canvas. Only xAxis/yAxis/series here.
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", min: 0, max: 100, axisLabel: { formatter: "{value}%" } },
    series: series.map((s) => ({
      type: "line" as const,
      name: s.name,
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.08 },
      lineStyle: { color },
      itemStyle: { color },
      data: s.data.length ? s.data : flatSeries(),
    })),
  };
}

const cpuTrendOption = computed<EChartsOption>(() =>
  utilOption(
    clusterCpuUtilization.value.length
      ? clusterCpuUtilization.value
      : [{ name: t("monitoring.kubernetes.shared.cpu"), data: [] }],
    "#6366f1",
  ),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  utilOption(
    clusterMemoryUtilization.value.length
      ? clusterMemoryUtilization.value
      : [{ name: t("monitoring.kubernetes.shared.memory"), data: [] }],
    "#22c55e",
  ),
);

// Derived props for the detail drawer (from shared helpers)
const detailStatus = computed(() =>
  selectedCluster.value
    ? getStatusConfig(selectedCluster.value.status)
    : { type: "default" as const, label: "—" },
);
const detailProviderIcon = computed(() =>
  getProviderIcon(selectedCluster.value?.provider),
);
const detailProviderLabel = computed(() =>
  getProviderLabel(selectedCluster.value?.provider),
);
const detailKeyHint = computed(() =>
  selectedCluster.value?.apiKeyId
    ? keyHint(selectedCluster.value.apiKeyId)
    : t('monitoring.kubernetes.clusters.unbound'),
);
</script>

<template>
  <div class="page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('monitoring.kubernetes.clusters.title')"
      :subtitle="t('monitoring.kubernetes.clusters.subtitle', { company: brandDefaults.companyName })"
    >
      <template #actions>
        <n-button
          type="primary"
          @click="handleOpenRegister"
        >
          <template #icon>
            <TfoIcon icon="add" />
          </template>
          {{ t('monitoring.kubernetes.clusters.registerCluster') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <!-- Stat summary -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="network-enterprise"
        accent="primary"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.clusters.statTotal')"
        :value="totalCount"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.clusters.statHealthy')"
        :value="healthyCount"
      />
      <TfoStatCard
        icon="warning-filled"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.clusters.statDegraded')"
        :value="degradedCount"
      />
      <TfoStatCard
        icon="pending"
        :label="t('monitoring.kubernetes.clusters.statPending')"
        :value="pendingCount"
      />
    </div>

    <!-- Shared multi-tenant filter — provider/region (cluster IS the data) -->
    <K8sFilterSection
      :fields="['provider', 'region']"
      :filtered-count="filteredClusters.length"
      :total-count="totalCount"
      @apply="fetchClusters"
      @reset="resetFilters"
    >
      <template #extra>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="magnify" />
            {{ t('monitoring.kubernetes.clusters.status') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusFilterOptions"
            :placeholder="t('monitoring.kubernetes.clusters.allStatuses')"
            size="small"
            class="filter-select"
            clearable
          />
        </div>
      </template>
    </K8sFilterSection>

    <!-- Trends -->
    <TfoSectionCard
      :title="t('monitoring.kubernetes.shared.trends')"
      icon="chart-line"
      v-model:collapsed="trendsCollapsed"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="K8S10001"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.clusterCpuUtil')"
          :subtitle="t('monitoring.kubernetes.overview.clusterCpuUtilSubtitle')"
          :description="t('monitoring.kubernetes.overview.clusterCpuUtilSubtitle')"
          :option="cpuTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10002"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.overview.clusterMemUtil')"
          :subtitle="t('monitoring.kubernetes.overview.clusterMemUtilSubtitle')"
          :description="t('monitoring.kubernetes.overview.clusterMemUtilSubtitle')"
          :option="memoryTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- Cluster table — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.clusters.registeredClusters')"
      icon="list"
      :columns="(columns as any)"
      :data="filteredClusters"
      :loading="loading"
      :scroll-x="1400"
      searchable
      :search-placeholder="t('monitoring.kubernetes.clusters.searchPlaceholder')"
      exportable
      export-filename="kubernetes-clusters"
      show-count
      :count-label="t('monitoring.kubernetes.clusters.registeredClusters')"
    />

    <!-- ====== Register Cluster Modal ====== -->
    <n-modal
      v-model:show="showRegisterModal"
      :mask-closable="false"
      preset="card"
      :title="
        newClusterId ? t('monitoring.kubernetes.clusters.modalRegistered') : t('monitoring.kubernetes.clusters.modalRegister')
      "
      style="width: 760px; max-height: 88vh"
      :closable="true"
      @close="handleCloseModal"
    >
      <!-- Success state: cluster ID + setup instructions -->
      <template v-if="newClusterId">
        <div class="success-panel">
          <div class="success-icon-wrap">
            <TfoIcon
              icon="checkmark-filled"
              class="success-icon"
            />
          </div>
          <p class="success-subtitle">
            {{ t('monitoring.kubernetes.clusters.successSubtitle') }}
          </p>

          <div class="cluster-id-box">
            <span class="cluster-id-label">{{ t('monitoring.kubernetes.clusters.clusterIdLabel') }}</span>
            <div class="cluster-id-value">
              <code class="cluster-id-code">{{ newClusterId }}</code>
              <n-button
                text
                size="small"
                :title="t('monitoring.kubernetes.clusters.copyToClipboard')"
                @click="handleCopyId(newClusterId!)"
              >
                <template #icon>
                  <TfoIcon icon="copy-file" />
                </template>
              </n-button>
            </div>
          </div>

          <n-alert
            type="info"
            :bordered="false"
            class="setup-alert"
          >
            <template #header>
              {{ t('monitoring.kubernetes.clusters.agentConfig') }}
            </template>
            <p style="margin: 0 0 6px">
              Set in <code>.env</code>:
            </p>
            <pre class="code-block">
TELEMETRYFLOW_K8S_CLUSTER_ID={{ newClusterId }}</pre>
            <p style="margin: 8px 0 6px">
              Or in <code>config.yaml</code>:
            </p>
            <pre class="code-block">
collectors:
  kubernetes:
    enabled: true
    cluster_id: "{{ newClusterId }}"</pre>
            <n-divider style="margin: 10px 0" />
            <p style="margin: 0 0 6px; font-weight: 600">
              {{ t('monitoring.kubernetes.clusters.agentAuthHeaders') }}
            </p>
            <pre class="code-block">
x-telemetryflow-key-id: &lt;tfk_KEY_ID&gt;
x-telemetryflow-key-secret: &lt;tfs_KEY_SECRET&gt;
x-telemetryflow-encryption-key: &lt;ENCRYPT_KEY&gt;</pre>
            <p style="margin: 8px 0 0; font-size: 0.8rem; opacity: 0.7">
              {{ t('monitoring.kubernetes.clusters.restartNote') }}
            </p>
          </n-alert>
        </div>
      </template>

      <!-- Registration form — vertical tab layout -->
      <template v-else>
        <div class="tfo-modal-layout">
          <!-- Left: Vertical Tabs -->
          <div class="tfo-modal-tabs">
            <div
              v-for="tab in registerFormTabs"
              :key="tab.value"
              class="tfo-modal-tab-item"
              :class="{ active: registerActiveTab === tab.value }"
              @click="registerActiveTab = tab.value"
            >
              <TfoIcon
                :icon="tab.icon"
                class="tfo-modal-tab-icon"
              />
              <span class="tfo-modal-tab-label">{{ tab.label }}</span>
            </div>
            <div class="tfo-modal-tab-desc">
              <p>{{ registerTabDescriptions[registerActiveTab] }}</p>
            </div>
          </div>

          <!-- Right: Form Content -->
          <div class="tfo-modal-content">
            <n-scrollbar style="max-height: calc(88vh - 200px)">
              <n-form
                ref="formRef"
                :model="registerForm"
                label-placement="top"
                require-mark-placement="right-hanging"
              >
                <!-- Basic Info Tab -->
                <template v-if="registerActiveTab === 'basic'">
                  <div class="tfo-modal-box">
                    <n-form-item
                      :label="t('monitoring.kubernetes.clusters.clusterName')"
                      path="name"
                      :rule="[
                        {
                          required: true,
                          message: t('monitoring.kubernetes.clusters.nameRequired'),
                          trigger: 'blur',
                        },
                      ]"
                    >
                      <n-input
                        v-model:value="registerForm.name"
                        :placeholder="t('monitoring.kubernetes.clusters.phName')"
                        clearable
                      />
                    </n-form-item>
                    <n-form-item
                      :label="t('monitoring.kubernetes.clusters.displayName')"
                      path="displayName"
                    >
                      <n-input
                        v-model:value="registerForm.displayName"
                        :placeholder="t('monitoring.kubernetes.clusters.phDisplayName')"
                        clearable
                      />
                    </n-form-item>
                    <n-form-item
                      :label="t('monitoring.kubernetes.clusters.cloudProvider')"
                      path="provider"
                    >
                      <TfoSelect
                        v-model:value="registerForm.provider"
                        :options="providerFormOptions"
                        :placeholder="t('monitoring.kubernetes.clusters.phProvider')"
                        clearable
                      />
                    </n-form-item>
                    <n-form-item
                      :label="t('monitoring.kubernetes.clusters.region')"
                      path="region"
                    >
                      <n-input
                        v-model:value="registerForm.region"
                        :placeholder="t('monitoring.kubernetes.clusters.phRegion')"
                        clearable
                      />
                    </n-form-item>
                  </div>
                </template>

                <!-- Connection Tab -->
                <template v-if="registerActiveTab === 'connection'">
                  <div class="tfo-modal-box">
                    <n-form-item
                      :label="t('monitoring.kubernetes.clusters.apiServerUrl')"
                      path="apiServerUrl"
                    >
                      <n-input
                        v-model:value="registerForm.apiServerUrl"
                        :placeholder="t('monitoring.kubernetes.clusters.phApiServer')"
                        clearable
                      />
                    </n-form-item>
                    <n-form-item
                      :label="t('monitoring.kubernetes.clusters.k8sVersion')"
                      path="version"
                    >
                      <n-input
                        v-model:value="registerForm.version"
                        :placeholder="t('monitoring.kubernetes.clusters.phVersion')"
                        clearable
                      />
                    </n-form-item>
                  </div>
                </template>

                <!-- Integration Tab -->
                <template v-if="registerActiveTab === 'integration'">
                  <div class="tfo-modal-box">
                    <n-form-item path="apiKeyId">
                      <template #label>
                        <div
                          style="
                            display: flex;
                            align-items: center;
                            gap: 6px;
                            font-weight: 500;
                          "
                        >
                          <TfoIcon
                            icon="password"
                            :size="15"
                          />
                          {{ t('monitoring.kubernetes.clusters.bindApiKey') }}
                          <n-tag
                            size="tiny"
                            :bordered="false"
                          >
                            {{ t('monitoring.kubernetes.clusters.optional') }}
                          </n-tag>
                        </div>
                      </template>
                      <TfoSelect
                        v-model:value="registerForm.apiKeyId"
                        :options="apiKeyOptions"
                        :loading="apiKeysLoading"
                        :placeholder="t('monitoring.kubernetes.clusters.phApiKeyRegister')"
                        clearable
                        filterable
                      />
                    </n-form-item>
                    <n-alert
                      v-if="registerForm.apiKeyId"
                      type="info"
                      :bordered="false"
                      style="font-size: 0.8rem"
                    >
                      The TFO Agent will use this key's
                      <code>tfk_/tfs_</code> credentials to authenticate
                      ingestion calls. You can rebind later via the key icon in
                      the cluster list.
                    </n-alert>
                    <n-alert
                      v-else
                      type="default"
                      :bordered="false"
                      show-icon
                      style="font-size: 0.8rem"
                    >
                      <template #icon>
                        <TfoIcon icon="carbon:information" />
                      </template>
                      No API Key selected — when the TFO Agent calls
                      <code>agent-register</code>, it will auto-bind itself
                      using the key in its config.
                    </n-alert>
                  </div>
                </template>
              </n-form>
            </n-scrollbar>
          </div>
        </div>
      </template>

      <template #footer>
        <div class="tfo-modal-footer">
          <template v-if="newClusterId">
            <n-button
              type="primary"
              @click="handleCloseModal"
            >
              {{ t('monitoring.kubernetes.clusters.done') }}
            </n-button>
          </template>
          <template v-else>
            <n-button @click="handleCloseModal">
              {{ t('common.cancel') }}
            </n-button>
            <n-button
              type="primary"
              :loading="registerLoading"
              @click="handleRegister"
            >
              <template #icon>
                <TfoIcon icon="kubernetes" />
              </template>
              {{ t('monitoring.kubernetes.clusters.registerCluster') }}
            </n-button>
          </template>
        </div>
      </template>
    </n-modal>

    <!-- ====== Edit Cluster Modal ====== -->
    <n-modal
      v-model:show="showEditModal"
      :mask-closable="false"
      preset="card"
      :title="t('monitoring.kubernetes.clusters.modalEdit')"
      style="width: 760px; max-height: 88vh"
      :closable="true"
      @close="handleCloseEdit"
    >
      <div
        v-if="editTarget"
        class="tfo-modal-layout"
      >
        <!-- Left: Vertical Tabs -->
        <div class="tfo-modal-tabs">
          <div
            v-for="tab in registerFormTabs"
            :key="tab.value"
            class="tfo-modal-tab-item"
            :class="{ active: editActiveTab === tab.value }"
            @click="editActiveTab = tab.value"
          >
            <TfoIcon
              :icon="tab.icon"
              class="tfo-modal-tab-icon"
            />
            <span class="tfo-modal-tab-label">{{ tab.label }}</span>
          </div>
          <div class="tfo-modal-tab-desc">
            <p>{{ registerTabDescriptions[editActiveTab] }}</p>
          </div>
        </div>

        <!-- Right: Form Content -->
        <div class="tfo-modal-content">
          <n-scrollbar style="max-height: calc(88vh - 200px)">
            <n-form
              ref="editFormRef"
              :model="editForm"
              label-placement="top"
              require-mark-placement="right-hanging"
            >
              <!-- Basic Info Tab -->
              <template v-if="editActiveTab === 'basic'">
                <div class="tfo-modal-box">
                  <!-- Cluster ID — readonly -->
                  <n-form-item :label="t('monitoring.kubernetes.clusters.clusterId')">
                    <n-input
                      :value="editTarget.id"
                      readonly
                      :input-props="{
                        style:
                          'font-family:monospace;font-size:12px;opacity:0.7;cursor:default',
                      }"
                    >
                      <template #suffix>
                        <n-button
                          text
                          size="small"
                          :title="t('monitoring.kubernetes.clusters.copyClusterId')"
                          @click="handleCopyId(editTarget!.id)"
                        >
                          <template #icon>
                            <TfoIcon icon="copy-file" />
                          </template>
                        </n-button>
                      </template>
                    </n-input>
                  </n-form-item>
                  <n-form-item
                    :label="t('monitoring.kubernetes.clusters.clusterName')"
                    path="name"
                    :rule="[
                      {
                        required: true,
                        message: t('monitoring.kubernetes.clusters.nameRequired'),
                        trigger: 'blur',
                      },
                    ]"
                  >
                    <n-input
                      v-model:value="editForm.name"
                      :placeholder="t('monitoring.kubernetes.clusters.phName')"
                      clearable
                    />
                  </n-form-item>
                  <n-form-item
                    :label="t('monitoring.kubernetes.clusters.displayName')"
                    path="displayName"
                  >
                    <n-input
                      v-model:value="editForm.displayName"
                      :placeholder="t('monitoring.kubernetes.clusters.phDisplayName')"
                      clearable
                    />
                  </n-form-item>
                  <n-form-item
                    :label="t('monitoring.kubernetes.clusters.region')"
                    path="region"
                  >
                    <n-input
                      v-model:value="editForm.region"
                      :placeholder="t('monitoring.kubernetes.clusters.phRegion')"
                      clearable
                    />
                  </n-form-item>
                </div>
              </template>

              <!-- Connection Tab -->
              <template v-if="editActiveTab === 'connection'">
                <div class="tfo-modal-box">
                  <n-form-item
                    :label="t('monitoring.kubernetes.clusters.apiServerUrl')"
                    path="apiServerUrl"
                  >
                    <n-input
                      v-model:value="editForm.apiServerUrl"
                      :placeholder="t('monitoring.kubernetes.clusters.phApiServer')"
                      clearable
                    />
                  </n-form-item>
                  <n-form-item
                    :label="t('monitoring.kubernetes.clusters.k8sVersion')"
                    path="version"
                  >
                    <n-input
                      v-model:value="editForm.version"
                      :placeholder="t('monitoring.kubernetes.clusters.phVersion')"
                      clearable
                    />
                  </n-form-item>
                </div>
              </template>

              <!-- Integration Tab -->
              <template v-if="editActiveTab === 'integration'">
                <div class="tfo-modal-box">
                  <n-form-item path="apiKeyId">
                    <template #label>
                      <div
                        style="
                          display: flex;
                          align-items: center;
                          gap: 6px;
                          font-weight: 500;
                        "
                      >
                        <TfoIcon
                          icon="password"
                          :size="15"
                        />
                        {{ t('monitoring.kubernetes.clusters.bindApiKey') }}
                        <n-tag
                          size="tiny"
                          :bordered="false"
                        >
                          {{ t('monitoring.kubernetes.clusters.optional') }}
                        </n-tag>
                      </div>
                    </template>
                    <TfoSelect
                      v-model:value="editForm.apiKeyId"
                      :options="apiKeyOptions"
                      :loading="apiKeysLoading"
                      :placeholder="t('monitoring.kubernetes.clusters.phApiKeyEdit')"
                      clearable
                      filterable
                    />
                  </n-form-item>
                  <n-alert
                    v-if="editForm.apiKeyId"
                    type="info"
                    :bordered="false"
                    style="font-size: 0.8rem"
                  >
                    The TFO Agent will use this key's
                    <code>tfk_/tfs_</code> credentials to authenticate ingestion
                    calls.
                  </n-alert>
                  <n-alert
                    v-else
                    type="warning"
                    :bordered="false"
                    style="font-size: 0.8rem"
                  >
                    {{ t('monitoring.kubernetes.clusters.editUnbindNote') }}
                  </n-alert>
                </div>
              </template>
            </n-form>
          </n-scrollbar>
        </div>
      </div>

      <template #footer>
        <div class="tfo-modal-footer">
          <n-button @click="handleCloseEdit">
            {{ t('common.cancel') }}
          </n-button>
          <n-button
            type="primary"
            :loading="editLoading"
            @click="handleEdit"
          >
            <template #icon>
              <TfoIcon icon="save" />
            </template>
            {{ t('common.saveChanges') }}
          </n-button>
        </div>
      </template>
    </n-modal>

    <!-- ====== Bind API Key Modal ====== -->
    <n-modal
      v-model:show="showBindModal"
      :mask-closable="false"
      preset="card"
      :title="t('monitoring.kubernetes.clusters.modalBind')"
      style="width: 520px"
      :closable="true"
      @close="handleCloseBind"
    >
      <div
        v-if="bindTarget"
        class="bind-panel"
      >
        <div class="bind-cluster-info">
          <TfoIcon
            :icon="getProviderIcon(bindTarget.provider)"
            :size="18"
            style="color: var(--n-text-color-3)"
          />
          <div>
            <div style="font-weight: 600">
              {{ bindTarget.displayName ?? bindTarget.name }}
            </div>
            <div
              style="
                font-size: 11px;
                font-family: monospace;
                opacity: 0.55;
                margin-top: 2px;
              "
            >
              {{ bindTarget.id }}
            </div>
          </div>
        </div>

        <n-divider style="margin: 12px 0" />

        <n-form label-placement="top">
          <n-form-item>
            <template #label>
              <div style="display: flex; align-items: center; gap: 6px">
                <TfoIcon
                  icon="password"
                  :size="14"
                />
                API Key for Agent Authentication
              </div>
            </template>
            <TfoSelect
              v-model:value="bindApiKeyId"
              :options="apiKeyOptions"
              :loading="apiKeysLoading"
              :placeholder="t('monitoring.kubernetes.clusters.phApiKeyBind')"
              clearable
              filterable
            />
          </n-form-item>
        </n-form>

        <n-alert
          type="info"
          :bordered="false"
          style="font-size: 0.8rem"
        >
          {{ t('monitoring.kubernetes.clusters.agentAuthVia') }}
          <pre
            class="code-block"
            style="margin: 6px 0 0"
          >
x-telemetryflow-key-id: &lt;tfk_...&gt;
x-telemetryflow-key-secret: &lt;tfs_...&gt;
x-telemetryflow-encryption-key: &lt;encryptKey&gt;</pre>
        </n-alert>

        <div class="tfo-modal-footer">
          <n-button @click="handleCloseBind">
            {{ t('common.cancel') }}
          </n-button>
          <n-button
            v-if="bindApiKeyId"
            type="primary"
            :loading="bindLoading"
            @click="handleBind"
          >
            {{ t('monitoring.kubernetes.clusters.bindKey') }}
          </n-button>
          <n-button
            v-else
            type="warning"
            :loading="bindLoading"
            @click="handleBind"
          >
            {{ t('monitoring.kubernetes.clusters.unbindKey') }}
          </n-button>
        </div>
      </div>
    </n-modal>

    <!-- ====== Cluster Detail Drawer ====== -->
    <ClusterDetailDrawer
      v-model:show="showDetailDrawer"
      :selected-cluster="selectedCluster"
      :status-type="detailStatus.type"
      :status-label="detailStatus.label"
      :provider-icon="detailProviderIcon"
      :provider-label="detailProviderLabel"
      :key-hint="detailKeyHint"
    />
  </div>
</template>
