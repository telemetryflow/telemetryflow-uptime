/**
 * Pinia store setup
 */

import { createPinia } from "pinia";
import piniaPluginPersistedstate from "pinia-plugin-persistedstate";

const pinia = createPinia().use(piniaPluginPersistedstate);

export default pinia;

// Export stores
export { useAppStore } from "./app";
export { useAuthStore } from "./auth";
export { useMetricsStore } from "./metrics";
export { useLogsStore } from "./logs";
export { useTracesStore } from "./traces";
export { useExemplarsStore } from "./exemplars";
export { useCorrelationsStore } from "./correlations";
export { useDashboardStore } from "./dashboard";
export { useAlertsStore } from "./alerts";
export { useKubernetesStore } from "./kubernetes";
export { useAgentStore } from "./agent";
export { useInfraStore } from "./infra";
export { useLLMStore } from "./llm";
export { useReportsStore } from "./reports";
export { useUptimeStore } from "./uptime";
export { useDbClickhouseStore } from "./db-monitoring-clickhouse";
export { useDbPostgresqlStore } from "./db-monitoring-postgresql";
