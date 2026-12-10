/**
 * useClustersData — page data logic for the Kubernetes Clusters view.
 *
 * Holds ALL state, fetch, filters, computed lists/counts, table columns,
 * modal state (register / edit / bind), detail-drawer state and handlers so
 * `clusters.vue` stays a thin orchestrator (Agent Monitoring pattern).
 *
 * Real data preserved verbatim:
 *   - GET  /api/v2/monitoring/kubernetes/clusters  (kubernetesApi.listClusters)
 *   - POST register / PATCH update / PATCH bind-api-key / DELETE deregister
 */

import { h, ref, computed, onMounted, watch } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoTableActionMenu } from "@/platform";
import { NTag, useMessage, useDialog } from "naive-ui";
import type { FormInst } from "naive-ui";
import { kubernetesApi } from "@/api/kubernetes";
import type {
  K8sClusterDto,
  RegisterClusterRequest,
  UpdateClusterRequest,
} from "@/api/kubernetes";
import { apiKeysApi } from "@/api/apikeys";
import { usePagination } from "@/composables/usePagination";
import { copyToClipboard } from "@/utils/clipboard";
import { useKubernetesStore } from "@/store";

export function useClustersData() {
  const message = useMessage();
  const dialog = useDialog();
  const k8sStore = useKubernetesStore();

  const { resetPagination } = usePagination(10);

  // ==================== DATA ====================

  const clusters = ref<K8sClusterDto[]>([]);
  const loading = ref(false);
  const searchQuery = ref("");
  const filterStatus = ref<string | null>(null);

  watch(searchQuery, resetPagination);

  // Register modal state
  const showRegisterModal = ref(false);
  const registerLoading = ref(false);
  const newClusterId = ref<string | null>(null);

  // Vertical tab state for register modal
  const registerActiveTab = ref<"basic" | "connection" | "integration">("basic");
  const registerFormTabs = [
    { label: "Basic Info", value: "basic", icon: "carbon:information" },
    { label: "Connection", value: "connection", icon: "carbon:plug" },
    { label: "Integration", value: "integration", icon: "carbon:link" },
  ] as const;
  const registerTabDescriptions: Record<string, string> = {
    basic: "Set the cluster name, display name, cloud provider and region.",
    connection:
      "Optional API server URL and Kubernetes version for enhanced metadata.",
    integration:
      "Bind an API Key so the TFO Agent can authenticate ingestion calls.",
  };

  const formRef = ref<FormInst | null>(null);
  const registerForm = ref<RegisterClusterRequest & { apiKeyId?: string }>({
    name: "",
    displayName: "",
    provider: undefined,
    region: "",
    apiServerUrl: "",
    version: "",
    apiKeyId: undefined,
  });

  // Edit modal state
  const showEditModal = ref(false);
  const editLoading = ref(false);
  const editTarget = ref<K8sClusterDto | null>(null);
  const editActiveTab = ref<"basic" | "connection" | "integration">("basic");
  const editFormRef = ref<FormInst | null>(null);
  const editForm = ref<UpdateClusterRequest & { apiKeyId?: string | null }>({
    name: "",
    displayName: "",
    region: "",
    apiServerUrl: "",
    version: "",
    apiKeyId: undefined,
  });

  // Bind API Key modal state
  const showBindModal = ref(false);
  const bindTarget = ref<K8sClusterDto | null>(null);
  const bindApiKeyId = ref<string | null>(null);
  const bindLoading = ref(false);

  // Detail drawer state
  const showDetailDrawer = ref(false);
  const selectedCluster = ref<K8sClusterDto | null>(null);

  // API Keys list for selector
  const apiKeyOptions = ref<{ label: string; value: string }[]>([]);
  const apiKeysLoading = ref(false);

  // ==================== COMPUTED ====================

  const filteredClusters = computed(() => {
    return clusters.value.filter((c) => {
      if (
        searchQuery.value &&
        !c.name.toLowerCase().includes(searchQuery.value.toLowerCase()) &&
        !(c.displayName ?? "")
          .toLowerCase()
          .includes(searchQuery.value.toLowerCase()) &&
        !c.id.includes(searchQuery.value)
      )
        return false;
      // Provider filter is driven by the shared kubernetes store so the
      // clusters page participates in multi-tenant filtering alongside every
      // other k8s page (K8sFilterSection sets store.selectedProvider).
      if (k8sStore.selectedProvider && c.provider !== k8sStore.selectedProvider)
        return false;
      if (filterStatus.value && c.status !== filterStatus.value) return false;
      return true;
    });
  });

  const HEALTHY_STATUSES = new Set(["connected", "healthy", "active", "ready", "running"]);
  const DEGRADED_STATUSES = new Set(["degraded", "warning", "critical"]);
  const PENDING_STATUSES = new Set(["pending", "unknown", "disconnected", "error", "unreachable"]);

  const totalCount = computed(() => filteredClusters.value.length);
  const healthyCount = computed(
    () => filteredClusters.value.filter((c) => HEALTHY_STATUSES.has(c.status)).length,
  );
  const degradedCount = computed(
    () => filteredClusters.value.filter((c) => DEGRADED_STATUSES.has(c.status)).length,
  );
  const pendingCount = computed(
    () => filteredClusters.value.filter((c) => PENDING_STATUSES.has(c.status)).length,
  );

  // ==================== SELECT OPTIONS ====================

  const PROVIDER_OPTIONS = [
    { label: "AWS EKS", value: "eks" },
    { label: "GCP GKE", value: "gke" },
    { label: "Azure AKS", value: "aks" },
    { label: "Alibaba Cloud ACK", value: "ack" },
    { label: "Huawei Cloud CCE", value: "cce" },
    { label: "Rancher (RKE/RKE2)", value: "rancher" },
    { label: "Red Hat OpenShift", value: "openshift" },
    { label: "OKD", value: "okd" },
    { label: "MicroShift", value: "microshift" },
    { label: "KubeSphere", value: "kubesphere" },
    { label: "K3s", value: "k3s" },
    { label: "Kind (Local)", value: "kind" },
    { label: "Minikube", value: "minikube" },
    { label: "Self-Managed", value: "self-managed" },
    { label: "Other", value: "other" },
  ];

  const providerFilterOptions = [
    { label: "All Providers", value: null as unknown as string },
    ...PROVIDER_OPTIONS,
  ];

  const providerFormOptions = PROVIDER_OPTIONS;

  const statusFilterOptions = [
    { label: "All Statuses", value: null as unknown as string },
    { label: "Connected", value: "connected" },
    { label: "Healthy", value: "healthy" },
    { label: "Active", value: "active" },
    { label: "Degraded", value: "degraded" },
    { label: "Warning", value: "warning" },
    { label: "Disconnected", value: "disconnected" },
    { label: "Pending", value: "pending" },
    { label: "Unknown", value: "unknown" },
  ];

  // ==================== HELPERS ====================

  function getStatusConfig(status: string): {
    type: "success" | "warning" | "error" | "default" | "info";
    label: string;
  } {
    const map: Record<
      string,
      {
        type: "success" | "warning" | "error" | "default" | "info";
        label: string;
      }
    > = {
      connected: { type: "success", label: "Connected" },
      healthy: { type: "success", label: "Healthy" },
      active: { type: "success", label: "Active" },
      ready: { type: "success", label: "Ready" },
      running: { type: "success", label: "Running" },
      degraded: { type: "warning", label: "Degraded" },
      warning: { type: "warning", label: "Warning" },
      disconnected: { type: "error", label: "Disconnected" },
      critical: { type: "error", label: "Critical" },
      error: { type: "error", label: "Error" },
      unreachable: { type: "error", label: "Unreachable" },
      pending: { type: "info", label: "Pending" },
      provisioning: { type: "info", label: "Provisioning" },
      unknown: { type: "default", label: "Unknown" },
    };
    const key = status.toLowerCase();
    return map[key] ?? { type: "default", label: status };
  }

  function getProviderIcon(provider?: string): string {
    const map: Record<string, string> = {
      eks: "simple-icons:amazonaws",
      gke: "simple-icons:googlecloud",
      aks: "simple-icons:microsoftazure",
      ack: "simple-icons:alibabacloud",
      cce: "simple-icons:huawei",
      rancher: "simple-icons:rancher",
      openshift: "simple-icons:redhatopenshift",
      okd: "simple-icons:redhatopenshift",
      microshift: "simple-icons:redhatopenshift",
      kubesphere: "carbon:kubernetes",
      k3s: "carbon:kubernetes",
      kind: "carbon:kubernetes",
      minikube: "carbon:kubernetes",
    };
    return map[provider ?? ""] ?? "carbon:network-enterprise";
  }

  function getProviderIconColor(provider?: string): string {
    const map: Record<string, string> = {
      eks: "#FF9900",
      gke: "#4285F4",
      aks: "#0078D4",
      ack: "#FF6A00",
      cce: "#CF0A2C",
      rancher: "#0075A8",
      openshift: "#EE0000",
      okd: "#EE0000",
      microshift: "#EE0000",
      kubesphere: "#00C2B2",
      k3s: "#FFC61E",
      kind: "#326CE5",
      minikube: "#326CE5",
      "self-managed": "#326CE5",
    };
    return map[provider ?? ""] ?? "var(--n-text-color-3)";
  }

  function getProviderLabel(provider?: string): string {
    const map: Record<string, string> = {
      eks: "EKS",
      gke: "GKE",
      aks: "AKS",
      ack: "ACK",
      cce: "CCE",
      rancher: "Rancher",
      openshift: "OpenShift",
      okd: "OKD",
      microshift: "MicroShift",
      kubesphere: "KubeSphere",
      k3s: "K3s",
      kind: "Kind",
      minikube: "Minikube",
      "self-managed": "Self-Managed",
      other: "Other",
    };
    return map[provider ?? ""] ?? (provider ?? "—").toUpperCase();
  }

  function getProviderTagType(
    provider?: string,
  ): "default" | "success" | "info" | "warning" | "error" | "primary" {
    const map: Record<
      string,
      "default" | "success" | "info" | "warning" | "error" | "primary"
    > = {
      eks: "warning", // AWS orange
      gke: "error", // Google red
      aks: "info", // Azure blue
      ack: "warning", // Alibaba orange
      cce: "primary", // Huawei indigo
      rancher: "success", // Rancher green
      openshift: "error", // Red Hat red
      okd: "error",
      microshift: "error",
      kubesphere: "primary",
      k3s: "success",
      kind: "default",
      minikube: "default",
      "self-managed": "default",
      other: "default",
    };
    return map[provider ?? ""] ?? "default";
  }

  function keyHint(apiKeyId?: string): string {
    if (!apiKeyId) return "—";
    return apiKeyId.slice(0, 8) + "…";
  }

  // ==================== DATA LOADERS ====================

  async function fetchClusters() {
    loading.value = true;
    try {
      const result = await kubernetesApi.listClusters({});
      clusters.value = result.data;
    } catch (e: any) {
      message.error(`Failed to load clusters: ${e?.message ?? "Unknown error"}`);
    } finally {
      loading.value = false;
    }
  }

  async function fetchApiKeys() {
    apiKeysLoading.value = true;
    try {
      const result = await apiKeysApi.listApiKeys({
        isActive: true,
        pageSize: 100,
      });
      apiKeyOptions.value = result.data.map((k) => ({
        label: `${k.name} (…${k.keyHint})`,
        value: k.id,
      }));
    } catch {
      // API keys not critical — silently fail
      apiKeyOptions.value = [];
    } finally {
      apiKeysLoading.value = false;
    }
  }

  onMounted(async () => {
    await Promise.all([fetchClusters(), fetchApiKeys()]);
    // Trends: populate cluster CPU/memory utilization series. Without this the
    // store series stay empty and the trend charts render a flat zero line.
    await k8sStore.loadClusters();
    k8sStore.initializeSelection();
    if (!k8sStore.hasData) await k8sStore.fetchOverview();
  });

  // ==================== REGISTER ACTIONS ====================

  function handleOpenRegister() {
    newClusterId.value = null;
    registerActiveTab.value = "basic";
    registerForm.value = {
      name: "",
      displayName: "",
      provider: undefined,
      region: "",
      apiServerUrl: "",
      version: "",
      apiKeyId: undefined,
    };
    showRegisterModal.value = true;
  }

  function handleCloseModal() {
    showRegisterModal.value = false;
    newClusterId.value = null;
  }

  async function handleRegister() {
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
    registerLoading.value = true;
    try {
      const result = await kubernetesApi.registerCluster(registerForm.value);
      newClusterId.value = result.id;
      await fetchClusters();
      message.success("Cluster registered successfully");
    } catch (e: any) {
      message.error(`Registration failed: ${e?.message ?? "Unknown error"}`);
    } finally {
      registerLoading.value = false;
    }
  }

  // ==================== EDIT ACTIONS ====================

  function handleOpenEdit(cluster: K8sClusterDto) {
    editTarget.value = cluster;
    editActiveTab.value = "basic";
    editForm.value = {
      name: cluster.name,
      displayName: cluster.displayName ?? "",
      region: cluster.region ?? "",
      apiServerUrl: cluster.apiServerUrl ?? "",
      version: cluster.version ?? "",
      apiKeyId: cluster.apiKeyId ?? null,
    };
    showEditModal.value = true;
  }

  function handleCloseEdit() {
    showEditModal.value = false;
    editTarget.value = null;
  }

  async function handleEdit() {
    try {
      await editFormRef.value?.validate();
    } catch {
      return;
    }
    if (!editTarget.value) return;
    editLoading.value = true;
    try {
      const updated = await kubernetesApi.updateCluster(
        editTarget.value.id,
        editForm.value,
      );
      // Update in-place so mock changes are reflected without re-fetching K8S_ALL_CLUSTERS
      const idx = clusters.value.findIndex((c) => c.id === updated.id);
      if (idx !== -1) clusters.value[idx] = updated;
      else await fetchClusters();
      message.success("Cluster updated successfully");
      handleCloseEdit();
    } catch (e: any) {
      message.error(`Update failed: ${e?.message ?? "Unknown error"}`);
    } finally {
      editLoading.value = false;
    }
  }

  async function handleCopyId(id: string) {
    await copyToClipboard(id);
    message.success("Cluster ID copied to clipboard");
  }

  function handleDeregister(cluster: K8sClusterDto) {
    dialog.warning({
      title: "Deregister Cluster",
      content: `Are you sure you want to deregister "${cluster.displayName ?? cluster.name}"? This will stop all TFO Agent syncs and remove cluster data.`,
      positiveText: "Deregister",
      negativeText: "Cancel",
      onPositiveClick: async () => {
        try {
          await kubernetesApi.deregisterCluster(cluster.id);
          await fetchClusters();
          message.success("Cluster deregistered");
        } catch (e: any) {
          message.error(`Failed to deregister: ${e?.message ?? "Unknown error"}`);
        }
      },
    });
  }

  // ==================== BIND API KEY ACTIONS ====================

  function handleOpenBind(cluster: K8sClusterDto) {
    bindTarget.value = cluster;
    bindApiKeyId.value = cluster.apiKeyId ?? null;
    showBindModal.value = true;
  }

  function handleCloseBind() {
    showBindModal.value = false;
    bindTarget.value = null;
    bindApiKeyId.value = null;
  }

  async function handleBind() {
    if (!bindTarget.value) return;
    bindLoading.value = true;
    try {
      const result = await kubernetesApi.bindApiKey(
        bindTarget.value.id,
        bindApiKeyId.value,
      );
      // Update in-place — mock bindApiKey doesn't persist to K8S_ALL_CLUSTERS
      const idx = clusters.value.findIndex((c) => c.id === result.clusterId);
      if (idx !== -1) {
        clusters.value[idx] = {
          ...clusters.value[idx],
          apiKeyId: result.apiKeyId ?? undefined,
        };
      } else {
        await fetchClusters();
      }
      message.success(
        bindApiKeyId.value
          ? "API Key bound to cluster"
          : "API Key unbound from cluster",
      );
      handleCloseBind();
    } catch (e: any) {
      message.error(`Failed to update binding: ${e?.message ?? "Unknown error"}`);
    } finally {
      bindLoading.value = false;
    }
  }

  // ==================== DETAIL DRAWER ACTIONS ====================

  function handleViewDetails(cluster: K8sClusterDto) {
    selectedCluster.value = cluster;
    showDetailDrawer.value = true;
  }

  // ==================== TABLE COLUMNS ====================

  const columns = [
    {
      title: "CLUSTER",
      subtitle: "Cluster identity",
      key: "name",
      minWidth: 260,
      sorter: "default" as const,
      defaultSortOrder: "ascend",
      render: (row: K8sClusterDto) =>
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: "10px" } },
          [
            // Provider icon — vertically centered against both text lines
            h(TfoIcon, {
              icon: getProviderIcon(row.provider),
              size: 36,
              style: {
                color: getProviderIconColor(row.provider),
                flexShrink: 0,
              },
            }),
            // Two-line text block
            h(
              "div",
              { style: { display: "flex", flexDirection: "column", gap: "2px" } },
              [
                h(
                  "span",
                  { style: { fontWeight: 500, fontSize: "14px" } },
                  row.displayName ?? row.name,
                ),
                h(
                  "span",
                  {
                    style: {
                      fontSize: "11px",
                      opacity: 0.55,
                      fontFamily: "monospace",
                    },
                  },
                  row.id,
                ),
              ],
            ),
          ],
        ),
    },
    {
      title: "PROVIDER",
      subtitle: "Cloud platform",
      key: "provider",
      width: 130,
      align: "center",
      render: (row: K8sClusterDto) =>
        h(
          NTag,
          {
            size: "small",
            bordered: false,
            type: getProviderTagType(row.provider),
          },
          { default: () => getProviderLabel(row.provider) },
        ),
    },
    {
      title: "REGION",
      subtitle: "Deploy location",
      key: "region",
      width: 170,
      render: (row: K8sClusterDto) =>
        h("span", { style: { fontSize: "13px" } }, row.region ?? "—"),
    },
    {
      title: "STATUS",
      subtitle: "Connection state",
      key: "status",
      width: 130,
      align: "center",
      sorter: (a: K8sClusterDto, b: K8sClusterDto) => a.status.localeCompare(b.status),
      render: (row: K8sClusterDto) => {
        const cfg = getStatusConfig(row.status);
        return h(
          NTag,
          { size: "small", bordered: true, round: true, type: cfg.type },
          { default: () => cfg.label },
        );
      },
    },
    {
      title: "API KEY",
      subtitle: "Bound agent key",
      key: "apiKeyId",
      width: 130,
      render: (row: K8sClusterDto) =>
        row.apiKeyId
          ? h(
              NTag,
              {
                size: "small",
                bordered: false,
                type: "info",
                style: { fontFamily: "monospace", cursor: "pointer" },
                title: row.apiKeyId,
                onClick: () => {
                  copyToClipboard(row.apiKeyId!);
                  message.success("API Key ID copied");
                },
              },
              { default: () => keyHint(row.apiKeyId) },
            )
          : h(
              NTag,
              { size: "small", bordered: false, type: "default" },
              { default: () => "Unbound" },
            ),
    },
    {
      title: "NODES",
      subtitle: "Node count",
      key: "nodeCount",
      width: 110,
      align: "center",
      sorter: (a: K8sClusterDto, b: K8sClusterDto) => a.nodeCount - b.nodeCount,
      render: (row: K8sClusterDto) =>
        h("span", { style: { fontSize: "13px" } }, String(row.nodeCount)),
    },
    {
      title: "PODS",
      subtitle: "Running pods",
      key: "podCount",
      width: 110,
      align: "center",
      sorter: (a: K8sClusterDto, b: K8sClusterDto) => a.podCount - b.podCount,
      render: (row: K8sClusterDto) =>
        h("span", { style: { fontSize: "13px" } }, String(row.podCount)),
    },
    {
      title: "Namespace",
      subtitle: "Namespace count",
      key: "namespaceCount",
      width: 130,
      align: "center",
      render: (row: K8sClusterDto) =>
        h("span", { style: { fontSize: "13px" } }, String(row.namespaceCount)),
    },
    {
      title: "VERSION",
      subtitle: "K8s version",
      key: "version",
      width: 130,
      align: "center",
      render: (row: K8sClusterDto) =>
        h(
          "span",
          { style: { fontSize: "12px", fontWeight: 600 } },
          row.version ?? "—",
        ),
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 100,
      align: "center",
      fixed: "right" as const,
      render: (row: K8sClusterDto) =>
        h(TfoTableActionMenu, {
          actions: [
            { key: "view", icon: "carbon:magnify", label: "View Details" },
            { key: "edit", icon: "carbon:edit", label: "Edit Cluster" },
            { key: "copy", icon: "carbon:copy-file", label: "Copy Cluster ID" },
            {
              key: "bind",
              icon: "carbon:password",
              label: row.apiKeyId ? "Rebind API Key" : "Bind API Key",
            },
            { type: "divider" },
            {
              key: "deregister",
              icon: "carbon:trash-can",
              label: "Deregister",
              danger: true,
            },
          ],
          onAction: (key: string) => {
            if (key === "view") handleViewDetails(row);
            if (key === "edit") handleOpenEdit(row);
            if (key === "copy") handleCopyId(row.id);
            if (key === "bind") handleOpenBind(row);
            if (key === "deregister") handleDeregister(row);
          },
        }),
    },
  ];

  return {
    // data
    clusters,
    loading,
    searchQuery,
    filterStatus,
    filteredClusters,
    fetchClusters,
    resetFilters: () => {
      filterStatus.value = null;
      k8sStore.resetAllFilters();
    },
    // counts
    totalCount,
    healthyCount,
    degradedCount,
    pendingCount,
    // options
    providerFilterOptions,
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
    handleOpenBind,
    handleCloseBind,
    handleBind,
    // detail drawer
    showDetailDrawer,
    selectedCluster,
    handleViewDetails,
    // shared helpers
    getProviderIcon,
    getStatusConfig,
    getProviderLabel,
    keyHint,
    handleCopyId,
  };
}
