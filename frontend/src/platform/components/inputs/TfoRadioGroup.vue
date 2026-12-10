<script setup lang="ts">
// TfoRadioGroup — standard TFO radio group. Thin wrapper over NRadioGroup with
// `v-model:value` + attr/slot passthrough (children: NRadio / NRadioButton).
import { NRadioGroup } from "naive-ui";
defineProps<{ value?: string | number | null }>();
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:value": [v: string | number] }>();
</script>

<template>
  <NRadioGroup
    class="tfo-radio-group"
    :value="value"
    v-bind="$attrs"
    @update:value="(v: string | number) => emit('update:value', v)"
  >
    <slot />
  </NRadioGroup>
</template>
