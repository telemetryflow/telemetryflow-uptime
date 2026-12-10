<script setup lang="ts">
import { Icon } from '@iconify/vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';

withDefaults(defineProps<{
  icon?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionIcon?: string;
  actionTo?: string;
}>(), {
  icon: 'carbon:cloud-monitoring',
  actionIcon: 'carbon:add',
});

const emit = defineEmits<{
  (e: 'action'): void;
}>();
</script>

<template>
  <div style="display:flex;align-items:center;justify-content:center;padding:48px 24px">
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;max-width:420px">
      <Icon
        :icon="icon"
        width="56"
        :style="{ color: 'var(--text-muted)', opacity: 0.35 }"
      />
      <h3 style="font-size:1.1rem;font-weight:600;color:var(--text-primary);margin:0">{{ title }}</h3>
      <p v-if="subtitle" style="font-size:0.875rem;color:var(--text-muted);margin:0;line-height:1.5">{{ subtitle }}</p>
      <slot name="extra" />
      <TfoButton
        v-if="actionLabel"
        variant="primary"
        style="margin-top:6px"
        @click="actionTo ? $router.push(actionTo) : emit('action')"
      >
        <template #icon>
          <Icon :icon="actionIcon" />
        </template>
        {{ actionLabel }}
      </TfoButton>
      <slot name="footer" />
    </div>
  </div>
</template>
