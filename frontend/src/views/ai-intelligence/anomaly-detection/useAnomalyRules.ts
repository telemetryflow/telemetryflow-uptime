import { ref, computed, onMounted } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import { useMessage, useDialog } from "naive-ui";
import { useAIIntelligenceStore } from "@/store/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import { usePagination } from "@/composables/usePagination";
import { exportToCSV, exportToJSON, getExportFilename } from "@/utils/export";
import type { DetectionRule } from "@/types/ai-intelligence";
import type { RuleTemplate } from "./components/anomalyBadges";

// Built-in templates
function buildRuleTemplates(t: (key: string) => string): RuleTemplate[] {
  return [
    {
      id: "t1",
      name: t("aiIntelligence.anomaly.templates.t1.name"),
      description: t("aiIntelligence.anomaly.templates.t1.description"),
      signalType: "metric",
      detectionMethod: "zscore",
      metricName: "system.cpu.utilization",
      category: "Infrastructure",
      warningSigma: 2.5,
      criticalSigma: 3.5,
      tags: ["cpu", "infrastructure"],
    },
    {
      id: "t2",
      name: t("aiIntelligence.anomaly.templates.t2.name"),
      description: t("aiIntelligence.anomaly.templates.t2.description"),
      signalType: "metric",
      detectionMethod: "zscore",
      metricName: "system.memory.utilization",
      category: "Infrastructure",
      warningSigma: 2.5,
      criticalSigma: 3.5,
      tags: ["memory", "infrastructure"],
    },
    {
      id: "t3",
      name: t("aiIntelligence.anomaly.templates.t3.name"),
      description: t("aiIntelligence.anomaly.templates.t3.description"),
      signalType: "metric",
      detectionMethod: "iqr",
      metricName: "system.disk.io",
      category: "Infrastructure",
      warningSigma: 2.0,
      criticalSigma: 3.0,
      tags: ["disk", "infrastructure"],
    },
    {
      id: "t4",
      name: t("aiIntelligence.anomaly.templates.t4.name"),
      description: t("aiIntelligence.anomaly.templates.t4.description"),
      signalType: "metric",
      detectionMethod: "zscore",
      metricName: "system.network.io",
      category: "Infrastructure",
      warningSigma: 2.5,
      criticalSigma: 3.5,
      tags: ["network", "infrastructure"],
    },
    {
      id: "t5",
      name: t("aiIntelligence.anomaly.templates.t5.name"),
      description: t("aiIntelligence.anomaly.templates.t5.description"),
      signalType: "log",
      detectionMethod: "zscore",
      metricName: "http-error-rate",
      category: "Application",
      warningSigma: 2.0,
      criticalSigma: 3.0,
      tags: ["http", "errors", "application"],
    },
    {
      id: "t6",
      name: t("aiIntelligence.anomaly.templates.t6.name"),
      description: t("aiIntelligence.anomaly.templates.t6.description"),
      signalType: "log",
      detectionMethod: "zscore",
      metricName: "error-rate",
      category: "Application",
      warningSigma: 2.0,
      criticalSigma: 3.5,
      tags: ["logs", "errors", "application"],
    },
    {
      id: "t7",
      name: t("aiIntelligence.anomaly.templates.t7.name"),
      description: t("aiIntelligence.anomaly.templates.t7.description"),
      signalType: "log",
      detectionMethod: "zscore",
      metricName: "log-volume",
      category: "Application",
      warningSigma: 2.5,
      criticalSigma: 3.5,
      tags: ["logs", "volume", "application"],
    },
    {
      id: "t8",
      name: t("aiIntelligence.anomaly.templates.t8.name"),
      description: t("aiIntelligence.anomaly.templates.t8.description"),
      signalType: "trace",
      detectionMethod: "zscore",
      metricName: "p99-latency",
      category: "Performance",
      warningSigma: 2.0,
      criticalSigma: 3.0,
      tags: ["latency", "traces", "performance"],
    },
    {
      id: "t9",
      name: t("aiIntelligence.anomaly.templates.t9.name"),
      description: t("aiIntelligence.anomaly.templates.t9.description"),
      signalType: "trace",
      detectionMethod: "zscore",
      metricName: "error-span-rate",
      category: "Performance",
      warningSigma: 2.0,
      criticalSigma: 3.0,
      tags: ["errors", "traces", "performance"],
    },
    {
      id: "t10",
      name: t("aiIntelligence.anomaly.templates.t10.name"),
      description: t("aiIntelligence.anomaly.templates.t10.description"),
      signalType: "metric",
      detectionMethod: "zscore",
      metricName: "k8s.pod.restart_count",
      category: "Kubernetes",
      warningSigma: 2.0,
      criticalSigma: 3.0,
      tags: ["kubernetes", "pods"],
    },
    {
      id: "t11",
      name: t("aiIntelligence.anomaly.templates.t11.name"),
      description: t("aiIntelligence.anomaly.templates.t11.description"),
      signalType: "metric",
      detectionMethod: "iqr",
      metricName: "k8s.node.memory.utilization",
      category: "Kubernetes",
      warningSigma: 2.5,
      criticalSigma: 3.5,
      tags: ["kubernetes", "nodes", "memory"],
    },
    {
      id: "t12",
      name: t("aiIntelligence.anomaly.templates.t12.name"),
      description: t("aiIntelligence.anomaly.templates.t12.description"),
      signalType: "metric",
      detectionMethod: "zscore",
      metricName: "container.cadvisor.cpu_throttled_seconds_total",
      category: "Kubernetes",
      warningSigma: 2.0,
      criticalSigma: 3.0,
      tags: ["kubernetes", "containers", "cpu"],
    },
  ];
}

export function useAnomalyRules() {
  const store = useAIIntelligenceStore();
  const { rules, rulesLoading } = storeToRefs(store);
  const { t } = useI18n();
  const message = useMessage();
  const dialog = useDialog();
  const { can } = usePermission();
  const ruleTemplates = computed(() => buildRuleTemplates(t));
  const { paginationConfig } = usePagination(15);
  const templatePagination = usePagination(15);

  const canWrite = computed(() => can("ai-intelligence:write"));
  const canDelete = computed(() => can("ai-intelligence:delete"));

  const activeTab = ref("my-rules");
  const searchQuery = ref("");
  const templateSearchQuery = ref("");
  const selectedCategory = ref("all");
  const modalVisible = ref(false);
  const editingRule = ref<DetectionRule | null>(null);

  const categories = computed(() => [
    "all",
    ...Array.from(new Set(ruleTemplates.value.map((tpl) => tpl.category))),
  ]);

  const statCards = computed(() => [
    {
      label: t("aiIntelligence.anomaly.rulesPage.stats.totalRules"),
      value: rules.value.length,
      icon: "carbon:rule",
      valueColor: "#3b82f6",
    },
    {
      label: t("aiIntelligence.anomaly.rulesPage.stats.activeRules"),
      value: rules.value.filter((r) => r.enabled).length,
      icon: "carbon:checkmark-outline",
      valueColor: "#22c55e",
    },
    {
      label: t("aiIntelligence.anomaly.rulesPage.stats.templates"),
      value: ruleTemplates.value.length,
      icon: "carbon:template",
      valueColor: "#8b5cf6",
    },
    {
      label: t("aiIntelligence.anomaly.rulesPage.stats.categories"),
      value: Math.max(0, categories.value.length - 1),
      icon: "carbon:categories",
      valueColor: "#f59e0b",
    },
  ]);

  const filteredTemplates = computed(() => {
    let list = ruleTemplates.value;
    if (selectedCategory.value !== "all")
      list = list.filter((t) => t.category === selectedCategory.value);
    if (templateSearchQuery.value) {
      const q = templateSearchQuery.value.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.includes(q)),
      );
    }
    return list;
  });

  const filteredRules = computed(() => {
    if (!searchQuery.value) return rules.value;
    const q = searchQuery.value.toLowerCase();
    return rules.value.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.metricName.toLowerCase().includes(q) ||
        r.signalType.toLowerCase().includes(q),
    );
  });

  // Handlers
  function openCreate() {
    editingRule.value = null;
    modalVisible.value = true;
  }
  function openEdit(rule: DetectionRule) {
    editingRule.value = rule;
    modalVisible.value = true;
  }

  function openCreateFromTemplate(template: RuleTemplate) {
    editingRule.value = {
      id: "",
      name: template.name,
      description: template.description,
      metricName: template.metricName,
      signalType: template.signalType,
      detectionMethod: template.detectionMethod,
      warningSigma: template.warningSigma,
      criticalSigma: template.criticalSigma,
      enabled: true,
      state: "initializing",
      baselineStatus: "pending",
      lastAnomalyScore: null,
    } as unknown as DetectionRule;
    modalVisible.value = true;
    activeTab.value = "my-rules";
  }

  async function handleToggle(rule: DetectionRule, enabled: boolean) {
    try {
      await store.toggleRule(rule.id, enabled);
      message.success(
        enabled
          ? t("aiIntelligence.anomaly.messages.ruleEnabled")
          : t("aiIntelligence.anomaly.messages.ruleDisabled"),
      );
    } catch {
      message.error(t("aiIntelligence.anomaly.messages.toggleFailed"));
    }
  }

  async function handleRecompute(rule: DetectionRule) {
    try {
      await store.recomputeBaseline(rule.id);
      message.success(t("aiIntelligence.anomaly.messages.recomputeTriggered"));
    } catch {
      message.error(t("aiIntelligence.anomaly.messages.recomputeFailed"));
    }
  }

  function handleDelete(rule: DetectionRule) {
    dialog.warning({
      title: t("aiIntelligence.anomaly.deleteDialog.title"),
      content: t("aiIntelligence.anomaly.deleteDialog.content", {
        name: rule.name,
      }),
      positiveText: t("aiIntelligence.anomaly.actions.delete"),
      negativeText: t("common.cancel"),
      onPositiveClick: async () => {
        try {
          await store.deleteRule(rule.id);
          message.success(t("aiIntelligence.anomaly.messages.ruleDeleted"));
        } catch {
          message.error(t("aiIntelligence.anomaly.messages.deleteFailed"));
        }
      },
    });
  }

  function handleExportCSV() {
    exportToCSV(
      filteredRules.value as unknown as Record<string, unknown>[],
      getExportFilename("detection-rules"),
    );
  }
  function handleExportJSON() {
    exportToJSON(filteredRules.value, getExportFilename("detection-rules"));
  }

  function refreshRules() {
    store.fetchRules();
  }

  onMounted(() => store.fetchRules());

  return {
    store,
    rules,
    rulesLoading,
    canWrite,
    canDelete,
    activeTab,
    searchQuery,
    templateSearchQuery,
    selectedCategory,
    modalVisible,
    editingRule,
    ruleTemplates,
    categories,
    statCards,
    filteredTemplates,
    filteredRules,
    paginationConfig,
    templatePagination,
    openCreate,
    openEdit,
    openCreateFromTemplate,
    handleToggle,
    handleRecompute,
    handleDelete,
    handleExportCSV,
    handleExportJSON,
    refreshRules,
  };
}
