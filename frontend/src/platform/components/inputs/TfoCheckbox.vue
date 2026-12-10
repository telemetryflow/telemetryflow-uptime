<script setup lang="ts">
// TfoCheckbox — standard TFO checkbox. Thin wrapper over NCheckbox with
// `v-model:checked` + attr/slot passthrough (label via slot or `label` attr).
import { NCheckbox } from "naive-ui";
defineProps<{ checked?: boolean }>();
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:checked": [v: boolean] }>();
</script>

<template>
  <NCheckbox
    class="tfo-checkbox"
    :checked="checked"
    v-bind="$attrs"
    @update:checked="(v: boolean) => emit('update:checked', v)"
  >
    <slot />
  </NCheckbox>
</template>
