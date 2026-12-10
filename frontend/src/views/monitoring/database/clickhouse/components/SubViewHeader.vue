<script setup lang="ts">
/**
 * SubViewHeader — standardized page header for the ClickHouse per-instance
 * sub-views (Query Analytics / Tables / Replication / Storage). Wraps
 * TfoPageHeader with a back button (prepend slot) that returns to the
 * instance detail, the sub-view icon + title, and an actions slot for
 * filter controls / refresh buttons.
 *
 * Replaces the per-view NCard + NSpace + NButton(TfoIcon) boilerplate so
 * every sub-view starts with the same header shape.
 */
import { NButton } from 'naive-ui';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

defineProps<{
  title: string;
  icon: string;
  subtitle?: string;
}>();

const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <TfoPageHeader
    :title="title"
    :subtitle="subtitle"
    :icon="icon"
  >
    <template #prepend>
      <NButton
        quaternary
        @click="emit('back')"
      >
        <template #icon>
          <TfoIcon icon="carbon:arrow-left" />
        </template>
      </NButton>
    </template>
    <template #actions>
      <slot name="actions" />
    </template>
  </TfoPageHeader>
</template>
