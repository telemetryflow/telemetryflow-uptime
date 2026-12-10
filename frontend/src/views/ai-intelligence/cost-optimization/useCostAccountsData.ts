// useCostAccountsData — state, fetch and CRUD handlers for cloud accounts.
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import { costOptimizationApi } from "@/api/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import type {
  CloudAccount,
  CreateCloudAccountRequest,
} from "@/types/ai-intelligence";
import { usd } from "./useCloudCostData";

export const PROVIDER_OPTIONS = [
  { label: "AWS", value: "aws" },
  { label: "GCP", value: "gcp" },
  { label: "Azure", value: "azure" },
  { label: "Alibaba Cloud", value: "alibaba" },
  { label: "Huawei Cloud", value: "huawei" },
  { label: "DigitalOcean", value: "digitalocean" },
];

type AccountForm = Partial<CreateCloudAccountRequest & { isEnabled: boolean }>;

function emptyForm(): AccountForm {
  return {
    name: "",
    provider: "aws",
    accountIdentifier: "",
    credentials: {},
    isEnabled: true,
  };
}

export function useCostAccountsData() {
  const message = useMessage();
  const { t } = useI18n();
  const { can } = usePermission();
  const canWrite = computed(() => can("ai-intelligence:write"));

  const loading = ref(false);
  const accounts = ref<CloudAccount[]>([]);
  const showModal = ref(false);
  const editingId = ref<string | null>(null);
  const formModel = ref<AccountForm>(emptyForm());

  // ── Filters (TFO Filter Section) ──────────────────────────────────────────
  const providerFilter = ref<string[]>([]);
  const statusFilter = ref<string[]>([]);

  const providerFilterOptions = computed(() => PROVIDER_OPTIONS);
  const statusFilterOptions = computed(() =>
    (["active", "pending", "error", "disabled"] as const).map((s) => ({
      label: t(`aiIntelligence.cost.accounts.status.${s}`),
      value: s,
    })),
  );

  const filteredAccounts = computed(() =>
    accounts.value.filter(
      (a) =>
        (providerFilter.value.length === 0 || providerFilter.value.includes(a.provider)) &&
        (statusFilter.value.length === 0 || statusFilter.value.includes(a.status)),
    ),
  );

  const statCards = computed(() => {
    const list = accounts.value;
    const activeCount = list.filter((a) => a.status === "active").length;
    const providerCount = new Set(list.map((a) => a.provider)).size;
    const totalSpend = list.reduce((s, a) => s + (a.mtdSpend ?? 0), 0);
    return [
      {
        label: t("aiIntelligence.cost.accounts.stats.total"),
        value: String(list.length),
        icon: "carbon:cloud",
        accent: "info" as const,
      },
      {
        label: t("aiIntelligence.cost.accounts.stats.active"),
        value: String(activeCount),
        icon: "carbon:checkmark-outline",
        accent: "success" as const,
        valueColor: "#10b981",
      },
      {
        label: t("aiIntelligence.cost.accounts.stats.providers"),
        value: String(providerCount),
        icon: "carbon:categories",
        accent: "primary" as const,
      },
      {
        label: t("aiIntelligence.cost.accounts.stats.mtdSpend"),
        value: usd(totalSpend),
        icon: "carbon:currency-dollar",
        accent: "warning" as const,
      },
    ];
  });

  async function load() {
    loading.value = true;
    try {
      const resp = await costOptimizationApi.listAccounts();
      accounts.value = resp.data;
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.accounts.messages.loadFailed"));
    } finally {
      loading.value = false;
    }
  }

  function openCreate() {
    editingId.value = null;
    formModel.value = emptyForm();
    showModal.value = true;
  }

  function openEdit(account: CloudAccount) {
    editingId.value = account.id;
    formModel.value = {
      name: account.name,
      provider: account.provider,
      accountIdentifier: account.accountIdentifier,
      isEnabled: account.isEnabled,
    };
    showModal.value = true;
  }

  async function save() {
    try {
      if (editingId.value) {
        await costOptimizationApi.updateAccount(editingId.value, {
          name: formModel.value.name,
          accountIdentifier: formModel.value.accountIdentifier,
          isEnabled: formModel.value.isEnabled,
        });
        message.success(t("aiIntelligence.cost.accounts.messages.updated"));
      } else {
        await costOptimizationApi.createAccount(
          formModel.value as CreateCloudAccountRequest,
        );
        message.success(t("aiIntelligence.cost.accounts.messages.created"));
      }
      showModal.value = false;
      load();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.accounts.messages.saveFailed"));
    }
  }

  async function remove(id: string) {
    try {
      await costOptimizationApi.deleteAccount(id);
      message.success(t("aiIntelligence.cost.accounts.messages.deleted"));
      load();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.accounts.messages.deleteFailed"));
    }
  }

  async function testConnection(id: string) {
    try {
      const result = await costOptimizationApi.testConnection(id);
      if (result.success) message.success(t("aiIntelligence.cost.accounts.messages.connectionSuccess"));
      else message.error(result.message ?? t("aiIntelligence.cost.accounts.messages.connectionFailed"));
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.accounts.messages.connectionFailed"));
    }
  }

  async function sync(id: string) {
    try {
      await costOptimizationApi.triggerSync(id);
      message.success(t("aiIntelligence.cost.accounts.messages.syncQueued"));
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("aiIntelligence.cost.accounts.messages.syncFailed"));
    }
  }

  onMounted(load);

  return {
    loading,
    canWrite,
    accounts,
    filteredAccounts,
    providerFilter,
    statusFilter,
    providerFilterOptions,
    statusFilterOptions,
    statCards,
    showModal,
    editingId,
    formModel,
    load,
    openCreate,
    openEdit,
    save,
    remove,
    testConnection,
    sync,
  };
}
