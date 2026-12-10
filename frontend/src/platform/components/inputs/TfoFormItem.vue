<script setup lang="ts">
// TfoFormItem — standard TFO form field row. Thin wrapper over NFormItem that
// forwards all attrs (label, path, rule, required, …) so validation still binds.
import { NFormItem } from "naive-ui";
defineOptions({ inheritAttrs: false });
</script>

<template>
  <NFormItem class="tfo-form-item" v-bind="$attrs">
    <slot />
    <template v-if="$slots.label" #label><slot name="label" /></template>
  </NFormItem>
</template>
