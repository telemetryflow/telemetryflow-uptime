import { computed, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import type { ShortcutTab } from "@/platform";

/**
 * Shared "Alerts family" shortcut rail — the row of quick-jump tabs that links
 * every alert/incident surface (Alerts, Alert Rules, Rule Templates).
 *
 * The notification surfaces (Channels, Notification Settings) live in
 * {@link useNotificationFamilyTabs}.
 *
 * Returns a computed so the labels react to locale changes.
 */
export function useAlertFamilyTabs(): ComputedRef<ShortcutTab[]> {
  const { t } = useI18n();
  return computed<ShortcutTab[]>(() => [
    { name: "alerts", label: t("nav.alerts"), icon: "carbon:warning-alt", route: "/operations/alerts" },
    { name: "rules", label: t("nav.alert-rules"), icon: "carbon:rule", route: "/operations/alerts/rules" },
    { name: "templates", label: t("nav.rule-templates"), icon: "carbon:catalog", route: "/operations/alerts/rule-templates" },
  ]);
}
