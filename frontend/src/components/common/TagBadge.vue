<template>
  <span :style="tagStyle">
    {{ label }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTagColors } from '@/composables/useTagColors';
import { useAppStore } from '@/store';

interface Props {
  label: string;
  index?: number;
  bold?: boolean;
  uppercase?: boolean;
}

const props = defineProps<Props>();

const appStore = useAppStore();
const { getColorByName, getColorByIndex } = useTagColors();

const isDark = computed(() => appStore.isDarkMode);

const tagStyle = computed(() => {
  let colors;

  if (props.index !== undefined) {
    colors = getColorByIndex(props.index, isDark.value);
  } else {
    colors = getColorByName(props.label, isDark.value);
  }

  return {
    display: 'inline-block',
    padding: '5px 10px',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: props.bold ? '700' : '500',
    border: `1px solid ${colors.border}`,
    whiteSpace: 'nowrap',
    transition: 'all 0.2s ease',
    backgroundColor: colors.bg,
    color: colors.text,
    textTransform: props.uppercase ? 'uppercase' : 'none',
  };
});
</script>
