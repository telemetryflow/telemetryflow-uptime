<script setup lang="ts">
// TfoDivider — standard TFO divider. Thin, theme-aware passthrough over NDivider
// (supports title slot, `dashed`, `vertical`, `title-placement`, etc. via $attrs).
import { NDivider } from "naive-ui";
defineOptions({ inheritAttrs: false });
</script>

<template>
  <NDivider class="tfo-divider" v-bind="$attrs">
    <slot />
  </NDivider>
</template>
