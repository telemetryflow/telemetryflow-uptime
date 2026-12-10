<script setup lang="ts">
// Threat-type breakdown — TfoUsageMeter inside ONE TfoSectionCard.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import { TfoUsageMeter, TfoEmptyState } from '@/platform';
import type { UsageItem } from '../useFirewallOpsData';

defineProps<{ items: UsageItem[]; loading: boolean }>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.firewall.ops.threatTypes.title')"
    :subtitle="t('network.firewall.ops.threatTypes.subtitle')"
    icon="carbon:virus"
    accent="error"
    v-model:collapsed="collapsed"
  >
    <TfoUsageMeter
      v-if="items.length"
      :items="items"
    />
    <TfoEmptyState
      v-else-if="!loading"
      icon="carbon:virus"
      :title="t('network.firewall.ops.threatTypes.empty')"
    />
  </TfoSectionCard>
</template>
