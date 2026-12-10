import { computed, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import type { ShortcutTab } from "@/platform";

/**
 * Shared "Notification family" shortcut rail — the row of quick-jump tabs for
 * the dedicated "Notifications" side-menu item: Channels and Notification
 * Settings. Both surfaces render this single source.
 *
 * Returns a computed so the labels react to locale changes.
 */
export function useNotificationFamilyTabs(): ComputedRef<ShortcutTab[]> {
  const { t } = useI18n();
  return computed<ShortcutTab[]>(() => [
    { name: "channels", label: t("nav.channels"), icon: "carbon:email", route: "/platform/settings/notification-channels" },
    { name: "notify", label: t("nav.notification-settings"), icon: "carbon:notification", route: "/platform/settings/notifications" },
  ]);
}
