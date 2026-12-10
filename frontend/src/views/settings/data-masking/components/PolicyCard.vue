<template>
  <div :class="{ 'policy-card-wrap--disabled': !policy.enabled }">
    <TfoDataGridCard
      icon="carbon:policy"
      :title="policy.name"
      :description="policy.description || t('settings.dataMasking.card.rulesConfigured', { n: policy.ruleCount })"
      :actions="cardActions"
      :footer-info="footerInfo"
      :clickable="false"
      @action="handleAction"
    >
      <template #tags>
        <n-tag
          :type="policy.enabled ? 'success' : 'default'"
          size="small"
          :bordered="false"
        >
          {{ policy.enabled ? t('settings.dataMasking.status.active') : t('settings.dataMasking.status.disabled') }}
        </n-tag>
        <div class="tag-spacer" />
        <n-switch
          v-if="canManage"
          :value="policy.enabled"
          :loading="saving"
          size="small"
          @update:value="$emit('toggle', policy.id, $event)"
          @click.stop
        />
      </template>
    </TfoDataGridCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { NTag, NSwitch } from 'naive-ui';
import TfoDataGridCard, {
  type GridCardAction,
  type GridCardFooterInfo,
} from '@/platform/components/data/TfoDataGridCard.vue';
import type { MaskingPolicy } from '@/types/data-masking';

const { t } = useI18n();

const props = defineProps<{
  policy: MaskingPolicy;
  saving: boolean;
  canWrite?: boolean;
  canDelete?: boolean;
  canManage?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggle', id: string, enabled: boolean): void;
  (e: 'edit', policy: MaskingPolicy): void;
  (e: 'delete', policy: MaskingPolicy): void;
  (e: 'test', policy: MaskingPolicy): void;
}>();

const cardActions = computed<GridCardAction[]>(() => {
  const actions: GridCardAction[] = [];
  if (props.canWrite)
    actions.push({ key: 'edit', label: t('settings.dataMasking.actions.editPolicy'), icon: 'carbon:edit' });
  actions.push({ key: 'test', label: t('settings.dataMasking.actions.testRules'), icon: 'carbon:play' });
  if (props.canDelete)
    actions.push({ key: 'delete', label: t('settings.dataMasking.actions.deletePolicy'), icon: 'carbon:trash-can', danger: true });
  return actions;
});

const footerInfo = computed<GridCardFooterInfo[]>(() => [
  {
    icon: 'carbon:ruler',
    text: `${props.policy.activeRuleCount}/${props.policy.ruleCount} ${t('settings.dataMasking.card.active')}`,
  },
  { icon: 'carbon:time', text: timeAgo(props.policy.updatedAt) },
]);

function handleAction(key: string) {
  if (key === 'edit') emit('edit', props.policy);
  else if (key === 'test') emit('test', props.policy);
  else if (key === 'delete') emit('delete', props.policy);
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return t('settings.dataMasking.card.justNow');
  if (mins < 60) return t('settings.dataMasking.card.minutesAgo', { n: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return t('settings.dataMasking.card.hoursAgo', { n: hrs });
  return t('settings.dataMasking.card.daysAgo', { n: Math.floor(hrs / 24) });
}
</script>

<style scoped lang="scss" src="@/styles/sfc/views/settings/data-masking/components/PolicyCard.scss"></style>
