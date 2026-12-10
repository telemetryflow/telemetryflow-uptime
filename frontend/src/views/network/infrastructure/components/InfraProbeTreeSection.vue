<script setup lang="ts">
// Collapsible probe-tree sidebar (Probe → Group → Device) in a TfoSectionCard.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { TfoTreeNav } from "@/platform";
import type { TreeNavNode } from "@/platform";

defineProps<{
  nodes: TreeNavNode[];
  defaultExpanded: string[];
  loading: boolean;
}>();

const emit = defineEmits<{ select: [node: TreeNavNode] }>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.infrastructure.tree.title')"
    :subtitle="t('network.infrastructure.tree.subtitle')"
    icon="carbon:tree-view"
    accent="info"
    v-model:collapsed="collapsed"
  >
    <TfoTreeNav
      :nodes="nodes"
      :loading="loading"
      :default-expanded="defaultExpanded"
      :empty-text="t('network.infrastructure.tree.empty')"
      @select="emit('select', $event)"
    />
  </TfoSectionCard>
</template>
