<script setup lang="ts">
// TfoInputNumber — standard TFO numeric input. Thin wrapper over NInputNumber
// (v-model:value + attr passthrough), full-width by default.
import { NInputNumber } from "naive-ui";
defineProps<{ value?: number | null }>();
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:value": [v: number | null] }>();
</script>

<template>
  <NInputNumber
    class="tfo-input-number"
    style="width: 100%"
    :value="value"
    v-bind="$attrs"
    @update:value="(v: number | null) => emit('update:value', v)"
  />
</template>
