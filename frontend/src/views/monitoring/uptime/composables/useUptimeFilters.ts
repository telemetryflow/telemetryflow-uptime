/**
 * useUptimeFilters — UI state for the Uptime monitoring list filters.
 *
 * Owns the raw filter refs (search query, status, type) and the option lists
 * bound to the Naive UI NSelect dropdowns in the page header. The actual fetch
 * trigger lives in `useUptimeMonitors` (it consumes these refs to build the
 * ListMonitorsQuery and exposes handleSearch / handleResetFilters).
 */

import { ref, computed, type Ref, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import {
  MONITOR_STATUS,
  MONITOR_TYPES,
  type MonitorStatus,
  type MonitorType,
} from "@/types/uptime";

export interface UseUptimeFiltersReturn {
  searchQuery: Ref<string>;
  filterStatus: Ref<MonitorStatus | null>;
  filterType: Ref<MonitorType | null>;
  statusOptions: ComputedRef<SelectOption[]>;
  typeOptions: ComputedRef<SelectOption[]>;
}

export function useUptimeFilters(): UseUptimeFiltersReturn {
  const { t } = useI18n();
  const searchQuery = ref("");
  const filterStatus = ref<MonitorStatus | null>(null);
  const filterType = ref<MonitorType | null>(null);

  const statusOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.uptime.filters.allStatus"), value: null },
    ...Object.entries(MONITOR_STATUS).map(([key, val]) => ({
      label: val.label,
      value: key as MonitorStatus,
    })),
  ] as SelectOption[]);

  const typeOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.uptime.filters.allTypes"), value: null },
    ...Object.entries(MONITOR_TYPES)
      .filter(([key]) => ["http", "https", "tcp", "ping", "dns"].includes(key))
      .map(([key, val]) => ({
        label: val.label,
        value: key as MonitorType,
      })),
  ] as SelectOption[]);

  return {
    searchQuery,
    filterStatus,
    filterType,
    statusOptions,
    typeOptions,
  };
}
