<script setup lang="ts">
// Grid of topology source tiles — each deep-links into its map feature.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoLinkTileCard } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { TopologySource } from "../useNetworkTopologyData";

interface Props {
  sources: TopologySource[];
}
defineProps<Props>();

const { t } = useI18n();
const collapsed = ref(false);

const emit = defineEmits<{ open: [source: TopologySource] }>();
</script>

<template>
  <TfoSectionCard
    :title="t('network.topology.sourcesTitle')"
    icon="carbon:data-share"
    accent="primary"
    v-model:collapsed="collapsed"
  >
  <div class="grid grid--3">
    <TfoLinkTileCard
      v-for="src in sources"
      :key="src.id"
      :title="src.title"
      :subtitle="src.subtitle"
      :description="src.description"
      :icon="src.icon"
      :color="src.color"
      :badge="src.badge === 'live' ? t('network.topology.badge.live') : t('network.topology.badge.soon')"
      :badge-type="src.badge === 'live' ? 'success' : 'warning'"
      :meta="src.dataSource"
      @click="emit('open', src)"
    />
  </div>
  </TfoSectionCard>
</template>
