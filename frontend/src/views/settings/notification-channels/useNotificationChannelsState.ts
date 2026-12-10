import { ref, computed, reactive, provide, inject, type InjectionKey } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage, useDialog } from "naive-ui";
import type { SelectOption } from "naive-ui";
import { useAlertsStore } from "@/store";
import { getChannelIcon } from "@/utils";
import type { NotificationChannel } from "@/types";
import { uptimeApi } from "@/api/uptime";
import type { Monitor } from "@/types/uptime";
import type { UsageItem } from "./notificationChannels.helpers";

type ChannelRuleEntry = { name: string; severity: string };
type ChannelMonitorEntry = { name: string; type: string; status: string };
type DefaultChannelOption = SelectOption & { icon?: string; channelType?: string };

export interface NotificationChannelsState {
  loading: boolean;
  testingChannelId: string | null;
  searchQuery: string;
  filterType: string[];
  filterStatus: string[];
  showModal: boolean;
  editingChannel: NotificationChannel | null;
  showDetailDrawer: boolean;
  selectedChannel: NotificationChannel | null;
  monitors: Monitor[];
  filteredChannels: NotificationChannel[];
  totalChannels: number;
  enabledChannels: number;
  disabledChannels: number;
  defaultChannelIds: string[];
  defaultChannelOptions: DefaultChannelOption[];
  channelRulesMap: Map<string, ChannelRuleEntry[]>;
  channelMonitorsMap: Map<string, ChannelMonitorEntry[]>;
  selectedChannelRules: ChannelRuleEntry[];
  selectedChannelMonitors: ChannelMonitorEntry[];
  getChannelUsageItems(channelId: string): UsageItem[];
  fetchMonitors(): Promise<void>;
  initialize(): void;
  openAddModal(): void;
  openEditModal(channel: NotificationChannel): void;
  handleModalSave(): void;
  handleToggle(id: string): Promise<void>;
  handleTest(id: string): Promise<void>;
  handleDelete(id: string): Promise<void>;
  confirmDelete(id: string): void;
  handleResetFilters(): void;
  handleDefaultsChange(ids: string[]): void;
  showChannelDetail(channel: NotificationChannel): void;
}

const STATE_KEY: InjectionKey<NotificationChannelsState> = Symbol("notificationChannelsState");

export function provideNotificationChannelsState(): NotificationChannelsState {
  const { t } = useI18n();
  const message = useMessage();
  const dialog = useDialog();
  const alertsStore = useAlertsStore();

  const loading = ref(false);
  const testingChannelId = ref<string | null>(null);
  const searchQuery = ref("");
  // Type + status are multi-select (empty array = all).
  const filterType = ref<string[]>([]);
  const filterStatus = ref<string[]>([]);
  const showModal = ref(false);
  const editingChannel = ref<NotificationChannel | null>(null);
  const showDetailDrawer = ref(false);
  const selectedChannel = ref<NotificationChannel | null>(null);
  const monitors = ref<Monitor[]>([]);

  const defaultChannelIds = computed(() => alertsStore.defaultChannelIds);

  const filteredChannels = computed(() => {
    let channels = alertsStore.notificationChannels;

    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      channels = channels.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.type.toLowerCase().includes(q) ||
          c.description?.toLowerCase().includes(q),
      );
    }

    if (filterType.value.length) {
      channels = channels.filter((c) => filterType.value.includes(c.type));
    }

    if (filterStatus.value.length) {
      channels = channels.filter((c) =>
        filterStatus.value.includes(c.enabled ? "enabled" : "disabled"),
      );
    }

    return channels;
  });

  const totalChannels = computed(() => alertsStore.notificationChannels.length);
  const enabledChannels = computed(() => alertsStore.notificationChannels.filter((c) => c.enabled).length);
  const disabledChannels = computed(() => alertsStore.notificationChannels.filter((c) => !c.enabled).length);

  const defaultChannelOptions = computed<DefaultChannelOption[]>(() =>
    alertsStore.notificationChannels.map((c) => ({
      label: c.name,
      value: c.id,
      icon: getChannelIcon(c.type),
      channelType: c.type,
      disabled: !c.enabled,
    })),
  );

  const channelRulesMap = computed(() => {
    const map = new Map<string, ChannelRuleEntry[]>();
    for (const rule of alertsStore.rules) {
      const channelIds = rule.channelIds || [];
      for (const cid of channelIds) {
        if (!map.has(cid)) map.set(cid, []);
        map.get(cid)!.push({ name: rule.name, severity: rule.severity });
      }
    }
    return map;
  });

  async function fetchMonitors() {
    try {
      const result = await uptimeApi.listMonitors({ pageSize: 1000 });
      monitors.value = result.data;
    } catch (error) {
      console.error("Failed to fetch monitors:", error);
    }
  }

  const channelMonitorsMap = computed(() => {
    const map = new Map<string, ChannelMonitorEntry[]>();
    for (const monitor of monitors.value) {
      const channelIds = monitor.notificationChannels || [];
      for (const cid of channelIds) {
        if (!map.has(cid)) map.set(cid, []);
        map.get(cid)!.push({ name: monitor.name, type: monitor.type, status: monitor.status });
      }
    }
    return map;
  });

  function getChannelUsageItems(channelId: string): UsageItem[] {
    const items: UsageItem[] = [];
    const rules = channelRulesMap.value.get(channelId) || [];
    for (const r of rules) {
      items.push({ name: r.name, source: "rule", severity: r.severity });
    }
    const mons = channelMonitorsMap.value.get(channelId) || [];
    for (const m of mons) {
      items.push({ name: m.name, source: "monitor", monitorType: m.type, monitorStatus: m.status });
    }
    return items;
  }

  const selectedChannelRules = computed(() => {
    if (!selectedChannel.value) return [];
    return channelRulesMap.value.get(selectedChannel.value.id) || [];
  });

  const selectedChannelMonitors = computed(() => {
    if (!selectedChannel.value) return [];
    return channelMonitorsMap.value.get(selectedChannel.value.id) || [];
  });

  function initialize() {
    fetchMonitors();
    alertsStore.fetchChannels();
  }

  function openAddModal() {
    editingChannel.value = null;
    showModal.value = true;
  }

  function openEditModal(channel: NotificationChannel) {
    editingChannel.value = channel;
    showModal.value = true;
  }

  function handleModalSave() {
    showModal.value = false;
    editingChannel.value = null;
  }

  async function handleToggle(id: string) {
    try {
      await alertsStore.toggleChannel(id);
    } catch {
      message.error(t("settings.notifications.messages.toggleFailed"));
    }
  }

  async function handleTest(id: string) {
    testingChannelId.value = id;
    try {
      await alertsStore.testChannel(id);
      message.success(t("settings.notifications.messages.testSuccess"));
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : t("settings.notifications.messages.testSendFailed");
      message.error(errMsg);
    } finally {
      testingChannelId.value = null;
    }
  }

  async function handleDelete(id: string) {
    try {
      const currentDefaults = alertsStore.defaultChannelIds;
      if (currentDefaults.includes(id)) {
        await alertsStore.saveDefaultChannels(currentDefaults.filter((cid) => cid !== id));
      }
      await alertsStore.deleteChannel(id);
      message.success(t("settings.notifications.messages.deleted"));
    } catch {
      message.error(t("settings.notifications.messages.deleteFailed"));
    }
  }

  function confirmDelete(id: string) {
    dialog.warning({
      title: t("settings.notifications.modal.deleteTitle"),
      content: t("settings.notifications.modal.deleteConfirm"),
      positiveText: t("settings.notifications.actions.delete"),
      negativeText: t("common.cancel"),
      onPositiveClick: () => handleDelete(id),
    });
  }

  function handleResetFilters() {
    searchQuery.value = "";
    filterType.value = [];
    filterStatus.value = [];
  }

  function handleDefaultsChange(ids: string[]) {
    alertsStore.saveDefaultChannels(ids);
  }

  function showChannelDetail(channel: NotificationChannel) {
    selectedChannel.value = channel;
    showDetailDrawer.value = true;
  }

  const state = reactive({
    loading,
    testingChannelId,
    searchQuery,
    filterType,
    filterStatus,
    showModal,
    editingChannel,
    showDetailDrawer,
    selectedChannel,
    monitors,
    filteredChannels,
    totalChannels,
    enabledChannels,
    disabledChannels,
    defaultChannelIds,
    defaultChannelOptions,
    channelRulesMap,
    channelMonitorsMap,
    selectedChannelRules,
    selectedChannelMonitors,
    getChannelUsageItems,
    fetchMonitors,
    initialize,
    openAddModal,
    openEditModal,
    handleModalSave,
    handleToggle,
    handleTest,
    handleDelete,
    confirmDelete,
    handleResetFilters,
    handleDefaultsChange,
    showChannelDetail,
  });

  provide(STATE_KEY, state);
  return state;
}

export function useNotificationChannelsState(): NotificationChannelsState {
  const state = inject(STATE_KEY);
  if (!state) {
    throw new Error(
      "useNotificationChannelsState() must be called within a component tree that has provided the state via provideNotificationChannelsState()",
    );
  }
  return state;
}
