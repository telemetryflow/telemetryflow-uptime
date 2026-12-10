<script setup lang="ts">
// Raw JSON section of TopologyDetailDrawer — canonical TfoRawJsonSection
// (framed "Raw JSON" header + collapsible "View Raw JSON" toggle + copy).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type {
  TopologyNode,
  TopologyRelationships,
} from "@/api/kubernetes-topology";

const props = defineProps<{
  node: TopologyNode | null;
  relationships: TopologyRelationships | null;
}>();

const rawData = computed<Record<string, unknown>>(() => ({
  node: props.node ?? {},
  relationships: props.relationships ?? {},
}));
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.topology.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
