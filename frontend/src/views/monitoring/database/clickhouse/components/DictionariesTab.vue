<script setup lang="ts">
/**
 * DictionariesTab — "Dictionaries" tab of the ClickHouse instance detail
 * page. Lazy-loads dictionaries for the instance (on first render) and
 * renders one row per dictionary with status / size / element count.
 * A Refresh button re-fetches on demand.
 */
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { NButton, NSpace, NSpin, NTag } from 'naive-ui';
import TfoCard from '@/platform/components/cards/TfoCard.vue';
import { useDbClickhouseStore } from '@/store/db-monitoring-clickhouse';
import type { DictionaryInfo } from '@/types/db-monitoring-clickhouse';

const props = defineProps<{ instanceId: string }>();

const { t } = useI18n();
const store = useDbClickhouseStore();

const dictionaries = computed<DictionaryInfo[]>(
  () => store.dictionaries?.dictionaries ?? [],
);

function dictionaryTagType(status: string): 'success' | 'error' | 'warning' {
  if (status === 'LOADED') return 'success';
  if (status === 'FAILED') return 'error';
  return 'warning';
}

onMounted(() => {
  void store.fetchDictionaries(props.instanceId);
});
</script>

<template>
  <section class="space-y-3">
    <h3 class="text-lg font-semibold">
      {{ t('monitoring.database.clickhouse.dictionaries.title') }}
    </h3>

    <div
      v-if="store.loadingDictionaries"
      class="text-center py-8"
    >
      <NSpin />
    </div>

    <div v-else-if="dictionaries.length">
      <TfoCard
        v-for="dict in dictionaries"
        :key="dict.name"
      >
        <NSpace
          justify="space-between"
          align="center"
        >
          <NSpace align="center">
            <NTag
              :type="dictionaryTagType(dict.status)"
              size="small"
            >
              {{ dict.status }}
            </NTag>
            <span class="font-medium">{{ dict.database }}.{{ dict.name }}</span>
            <span class="text-gray-400 text-xs">{{ dict.type }}</span>
          </NSpace>
          <NSpace>
            <span class="text-gray-400 text-xs">{{ t('monitoring.database.clickhouse.dictionaries.elements', { n: dict.element_count }) }}</span>
            <span class="text-gray-400 text-xs">{{ (dict.bytes_allocated / 1024 / 1024).toFixed(1) }} MB</span>
          </NSpace>
        </NSpace>
      </TfoCard>
    </div>

    <div
      v-else
      class="text-gray-400 text-sm py-8 text-center"
    >
      {{ t('monitoring.database.clickhouse.dictionaries.empty') }}
    </div>

    <NButton
      size="small"
      :loading="store.loadingDictionaries"
      @click="store.fetchDictionaries(instanceId)"
    >
      {{ t('common.refresh') }}
    </NButton>
  </section>
</template>
