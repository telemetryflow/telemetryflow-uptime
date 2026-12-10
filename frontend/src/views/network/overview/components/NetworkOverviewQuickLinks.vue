<script setup lang="ts">
// Quick links row — deep links to Network sub-features.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoLinkTileCard } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";

const { t } = useI18n();
const collapsed = ref(false);

const emit = defineEmits<{ navigate: [path: string] }>();

interface QuickLink {
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  path: string;
}

const links = computed<QuickLink[]>(() => [
  { title: t("network.quickLinks.devices.title"), subtitle: t("network.quickLinks.devices.subtitle"), icon: "carbon:network-4", color: "#3b82f6", path: "/network/devices" },
  { title: t("network.quickLinks.traffic.title"), subtitle: t("network.quickLinks.traffic.subtitle"), icon: "carbon:analytics", color: "#0d9488", path: "/network/traffic" },
  { title: t("network.quickLinks.traps.title"), subtitle: t("network.quickLinks.traps.subtitle"), icon: "carbon:event-schedule", color: "#f59e0b", path: "/network/traps" },
  { title: t("network.quickLinks.firewall.title"), subtitle: t("network.quickLinks.firewall.subtitle"), icon: "carbon:firewall", color: "#ef4444", path: "/network/firewall" },
  { title: t("network.quickLinks.vpn.title"), subtitle: t("network.quickLinks.vpn.subtitle"), icon: "carbon:vpn", color: "#8b5cf6", path: "/network/vpn" },
  { title: t("network.quickLinks.dns.title"), subtitle: t("network.quickLinks.dns.subtitle"), icon: "carbon:server-dns", color: "#6366f1", path: "/network/dns" },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('network.quickLinks.sectionTitle')"
    icon="carbon:link"
    accent="info"
    v-model:collapsed="collapsed"
  >
  <div class="grid grid--3">
    <TfoLinkTileCard
      v-for="link in links"
      :key="link.path"
      :title="link.title"
      :subtitle="link.subtitle"
      :icon="link.icon"
      :color="link.color"
      @click="emit('navigate', link.path)"
    />
  </div>
  </TfoSectionCard>
</template>
