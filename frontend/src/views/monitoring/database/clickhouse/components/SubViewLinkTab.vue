<script setup lang="ts">
/**
 * SubViewLinkTab — recurring "section + Full View button" pattern used by
 * the Tables / Replication / Storage tabs on the ClickHouse instance
 * detail page, plus the Queries placeholder. Renders a header row with
 * the tab title and a "Full View" button that navigates to the dedicated
 * sub-view route, then the default slot for the tab body.
 */
import { useI18n } from 'vue-i18n';
import { NButton, NSpace } from 'naive-ui';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

defineProps<{
  title: string;
  emptyText?: string;
}>();

const emit = defineEmits<{ 'full-view': [] }>();

const { t } = useI18n();
</script>

<template>
  <section class="space-y-3">
    <NSpace
      justify="space-between"
      align="center"
    >
      <h3 class="text-lg font-semibold">
        {{ title }}
      </h3>
      <NButton
        size="small"
        @click="emit('full-view')"
      >
        {{ t('monitoring.database.shared.fullView') }}
        <template #icon>
          <TfoIcon icon="carbon:arrow-right" />
        </template>
      </NButton>
    </NSpace>

    <div
      v-if="emptyText"
      class="text-gray-400 text-sm py-8 text-center"
    >
      {{ emptyText }}
    </div>
    <slot v-else />
  </section>
</template>
