<script setup lang="ts">
/**
 * InstanceDetailHeader — page header for the ClickHouse instance detail
 * page. Composed from TfoPageHeader (icon + title + subtitle slot for
 * status/cluster/version tags) with a back button in the prepend slot
 * and a Delete action in the actions slot.
 *
 * Replaces the original inline NCard/NSpace/NTag header block so the
 * detail page gets the standardized platform header treatment.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { NTag } from 'naive-ui';
import { TfoButton } from '@/platform';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import type { ClickHouseInstance } from '@/types/db-monitoring-clickhouse';
import { statusColor, type StatusTagType } from '../useClickhouseDetail';

const props = defineProps<{ instance: ClickHouseInstance }>();

const emit = defineEmits<{
  back: [];
  delete: [];
}>();

const { t } = useI18n();

const tagType = computed<StatusTagType>(() => statusColor(props.instance.status));
const subtitle = computed(
  () => `${props.instance.host}:${props.instance.httpPort}`,
);
</script>

<template>
  <TfoPageHeader
    :title="instance.name"
    :subtitle="subtitle"
    icon="carbon:data-base"
  >
    <template #prepend>
      <TfoButton
        variant="ghost"
        icon-only
        @click="emit('back')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:arrow-left" />
        </template>
      </TfoButton>
    </template>
    <template #subtitle>
      <NTag
        :type="tagType"
        size="small"
        class="mr-2"
      >
        {{ instance.status }}
      </NTag>
      <NTag
        v-if="instance.clusterName"
        size="small"
        class="mr-2"
      >
        {{ instance.clusterName }}
      </NTag>
      <span class="text-gray-400 text-sm">{{ instance.host }}:{{ instance.httpPort }}</span>
      <span
        v-if="instance.version"
        class="text-gray-400 text-sm ml-2"
      >v{{ instance.version }}</span>
    </template>
    <template #actions>
      <TfoButton
        variant="danger"
        @click="emit('delete')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:trash-can" />
        </template>
        {{ t('monitoring.database.shared.delete') }}
      </TfoButton>
    </template>
  </TfoPageHeader>
</template>
