<script setup lang="ts">
/**
 * ErrorNavTabs — Issues ⇄ Releases sub-navigation, rendered in the page header
 * actions slot on both the Issues List and the Releases page so the two sibling
 * surfaces switch consistently.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoSegmentedControl, type TfoSegmentOption } from "@/platform";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const ISSUES_PATH = "/operations/error-tracking";
const RELEASES_PATH = "/operations/error-tracking/releases";

const active = computed<string>(() =>
  route.path.startsWith(RELEASES_PATH) ? "releases" : "issues",
);

const options = computed<TfoSegmentOption[]>(() => [
  { value: "issues", label: t("monitoring.errorTracking.nav.issues"), icon: "carbon:warning-alt" },
  { value: "releases", label: t("monitoring.errorTracking.nav.releases"), icon: "carbon:tag" },
]);

function onUpdate(value: string | number) {
  const target = value === "releases" ? RELEASES_PATH : ISSUES_PATH;
  if (route.path !== target) void router.push(target);
}
</script>

<template>
  <TfoSegmentedControl
    :model-value="active"
    :options="options"
    @update:model-value="onUpdate"
  />
</template>
