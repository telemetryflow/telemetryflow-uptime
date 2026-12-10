<script setup lang="ts">
// TfoSwitch — standard TFO toggle. Thin wrapper over NSwitch (v-model:value).
import { NSwitch } from "naive-ui";
defineProps<{ value?: boolean }>();
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:value": [v: boolean] }>();
</script>

<template>
  <NSwitch
    class="tfo-switch"
    :value="value"
    v-bind="$attrs"
    @update:value="(v: boolean) => emit('update:value', v)"
  />
</template>
