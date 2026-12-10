import { computed, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import type { ShortcutTab } from "@/platform";

/**
 * Shared "Notification family" shortcut rail — the row of quick-jump tabs for
 * the dedicated "Notification" side-menu item: Channels, Deliveries, Templates
 * and Notification Settings.
 *
 * Split out of `useAlertFamilyTabs` (which kept the alert/incident surfaces)
 * so neither rail is overcrowded — the combined 11-tab rail was too dense.
 * Every notification surface (`settings/notification-channels`,
 * `notification-deliveries`, `notification-templates`, `notifications`) renders
 * this single source, so the rail stays identical across all of them.
 *
 * Returns a computed so the labels react to locale changes.
 */
export function useNotificationFamilyTabs(): ComputedRef<ShortcutTab[]> {
  const { t } = useI18n();
  return computed<ShortcutTab[]>(() => [
    { name: "channels", label: t("nav.channels"), icon: "carbon:email", route: "/platform/settings/notification-channels" },
    { name: "deliveries", label: t("nav.deliveries"), icon: "carbon:send-alt", route: "/platform/settings/notification-deliveries" },
    { name: "notification-templates", label: t("nav.notification-templates"), icon: "carbon:template", route: "/platform/settings/notification-templates" },
    { name: "notify", label: t("nav.notification-settings"), icon: "carbon:notification", route: "/platform/settings/notifications" },
  ]);
}
