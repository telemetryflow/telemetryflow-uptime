/**
 * Reports store
 * Pinia store for Reporting module
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type {
  ReportDefinition,
  ReportExecution,
  ReportStats,
  ReportStatus,
  CreateReportDefinitionRequest,
  UpdateReportDefinitionRequest,
  ListExecutionsQuery,
} from "@/types/report";
import { reportsApi } from "@/api/reports";

export const useReportsStore = defineStore("reports", () => {
  // State
  const definitions = ref<ReportDefinition[]>([]);
  const executions = ref<ReportExecution[]>([]);
  const currentExecution = ref<ReportExecution | null>(null);
  const stats = ref<ReportStats | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Getters
  const enabledDefinitions = computed(() =>
    definitions.value.filter((d) => d.enabled),
  );

  const definitionCount = computed(() => definitions.value.length);

  const recentExecutions = computed(() =>
    [...executions.value]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 10),
  );

  const completedExecutions = computed(() =>
    executions.value.filter((e) => e.status === "completed"),
  );

  const failedExecutions = computed(() =>
    executions.value.filter((e) => e.status === "failed"),
  );

  const executionsByStatus = computed(() => {
    const grouped: Record<ReportStatus, ReportExecution[]> = {
      pending: [],
      running: [],
      completed: [],
      failed: [],
    };

    executions.value.forEach((exec) => {
      grouped[exec.status].push(exec);
    });

    return grouped;
  });

  const executionsByDefinition = computed(() => {
    const grouped: Record<string, ReportExecution[]> = {};

    executions.value.forEach((exec) => {
      if (!grouped[exec.reportDefinitionId]) {
        grouped[exec.reportDefinitionId] = [];
      }
      grouped[exec.reportDefinitionId].push(exec);
    });

    return grouped;
  });

  // Actions
  async function fetchDefinitions() {
    loading.value = true;
    error.value = null;

    try {
      definitions.value = await reportsApi.listDefinitions();
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch report definitions";
      console.error("Failed to fetch report definitions:", e);
    } finally {
      loading.value = false;
    }
  }

  async function fetchDefinition(id: string): Promise<ReportDefinition | null> {
    try {
      const definition = await reportsApi.getDefinition(id);
      // Update in local state if exists
      const index = definitions.value.findIndex((d) => d.id === id);
      if (index >= 0) {
        definitions.value[index] = definition;
      }
      return definition;
    } catch (e) {
      console.error("Failed to fetch report definition:", e);
      throw e;
    }
  }

  async function createDefinition(
    data: CreateReportDefinitionRequest,
  ): Promise<ReportDefinition> {
    loading.value = true;
    error.value = null;

    try {
      const definition = await reportsApi.createDefinition(data);
      definitions.value.unshift(definition);
      return definition;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to create report definition";
      console.error("Failed to create report definition:", e);
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function updateDefinition(
    id: string,
    data: UpdateReportDefinitionRequest,
  ): Promise<ReportDefinition> {
    loading.value = true;
    error.value = null;

    try {
      const definition = await reportsApi.updateDefinition(id, data);
      const index = definitions.value.findIndex((d) => d.id === id);
      if (index >= 0) {
        definitions.value[index] = definition;
      }
      return definition;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to update report definition";
      console.error("Failed to update report definition:", e);
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function deleteDefinition(id: string): Promise<void> {
    loading.value = true;
    error.value = null;

    try {
      await reportsApi.deleteDefinition(id);
      definitions.value = definitions.value.filter((d) => d.id !== id);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to delete report definition";
      console.error("Failed to delete report definition:", e);
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function generateReport(id: string): Promise<ReportExecution> {
    loading.value = true;
    error.value = null;

    try {
      const execution = await reportsApi.generateReport(id);
      executions.value.unshift(execution);
      return execution;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to generate report";
      console.error("Failed to generate report:", e);
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function fetchExecutions(query: ListExecutionsQuery = {}) {
    loading.value = true;
    error.value = null;

    try {
      executions.value = await reportsApi.listExecutions(query);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch report executions";
      console.error("Failed to fetch report executions:", e);
    } finally {
      loading.value = false;
    }
  }

  async function fetchExecution(id: string): Promise<ReportExecution | null> {
    try {
      const execution = await reportsApi.getExecution(id);
      currentExecution.value = execution;
      // Update in local state if exists
      const index = executions.value.findIndex((e) => e.id === id);
      if (index >= 0) {
        executions.value[index] = execution;
      }
      return execution;
    } catch (e) {
      console.error("Failed to fetch report execution:", e);
      throw e;
    }
  }

  async function fetchStats() {
    try {
      stats.value = await reportsApi.getStats();
    } catch (e) {
      console.error("Failed to fetch report stats:", e);
    }
  }

  async function deleteExecution(id: string): Promise<void> {
    try {
      await reportsApi.deleteExecution(id);
      executions.value = executions.value.filter((e) => e.id !== id);
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to delete execution";
      console.error("Failed to delete execution:", e);
      throw e;
    }
  }

  function clearCurrentExecution() {
    currentExecution.value = null;
  }

  return {
    // State
    definitions,
    executions,
    currentExecution,
    stats,
    loading,
    error,
    // Getters
    enabledDefinitions,
    definitionCount,
    recentExecutions,
    completedExecutions,
    failedExecutions,
    executionsByStatus,
    executionsByDefinition,
    // Actions
    fetchDefinitions,
    fetchDefinition,
    createDefinition,
    updateDefinition,
    deleteDefinition,
    generateReport,
    fetchExecutions,
    fetchExecution,
    deleteExecution,
    fetchStats,
    clearCurrentExecution,
  };
});
