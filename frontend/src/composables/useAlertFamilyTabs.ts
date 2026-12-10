import { computed, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import type { ShortcutTab } from "@/platform";

/**
 * Shared "Alerts family" shortcut rail — the row of quick-jump tabs that links
 * every alert/incident surface (Alerts, Rules, Templates, Incidents, Events,
 * RCA Reports, Postmortems).
 *
 * Previously this array was copy-pasted byte-for-byte into
 * `operations/incidents`, `operations/events` and `operations/postmortems`.
 * It now lives here so the rail stays identical across all of them and IRM can
 * reuse (or extend) the same single source.
 *
 * The notification surfaces (Channels, Deliveries, Templates, Notification
 * Settings) were split out of this rail into {@link useNotificationFamilyTabs}
 * and live under the dedicated "Notification" side-menu item — the combined
 * rail had grown too crowded.
 *
 * Returns a computed so the labels react to locale changes.
 */
export function useAlertFamilyTabs(): ComputedRef<ShortcutTab[]> {
  const { t } = useI18n();
  return computed<ShortcutTab[]>(() => [
    { name: "alerts", label: t("nav.alerts"), icon: "carbon:warning-alt", route: "/operations/alerts" },
    { name: "rules", label: t("nav.alert-rules"), icon: "carbon:rule", route: "/operations/alerts/rules" },
    { name: "templates", label: t("nav.rule-templates"), icon: "carbon:catalog", route: "/operations/alerts/rule-templates" },
    { name: "incidents", label: t("nav.incidents"), icon: "carbon:events", route: "/operations/incidents" },
    { name: "events", label: t("nav.events"), icon: "carbon:list", route: "/operations/events" },
    { name: "rcas", label: t("nav.rca-reports"), icon: "carbon:ai-status", route: "/operations/rcas" },
    { name: "postmortems", label: t("nav.postmortems"), icon: "carbon:document", route: "/operations/postmortems" },
  ]);
}
