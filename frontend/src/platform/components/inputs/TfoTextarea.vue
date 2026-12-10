<script setup lang="ts">
// TfoTextarea — standard TFO multiline text input. Thin wrapper over NInput
// (type="textarea", v-model:value + full attr/slot passthrough) so autosize,
// count and clearable are preserved. Use instead of a raw <NInput type="textarea">.
import { NInput } from "naive-ui";
defineProps<{ value?: string; placeholder?: string }>();
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:value": [v: string] }>();
</script>

<template>
  <NInput
    class="tfo-textarea"
    type="textarea"
    :value="value"
    :placeholder="placeholder"
    v-bind="$attrs"
    @update:value="(v: string) => emit('update:value', v)"
  />
</template>
