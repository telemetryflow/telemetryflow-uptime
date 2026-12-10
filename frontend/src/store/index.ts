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
export { useAlertsStore } from "./alerts";
export { useLLMStore } from "./llm";
export { useUptimeStore } from "./uptime";
