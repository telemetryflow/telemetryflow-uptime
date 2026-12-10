<script setup lang="ts">
// TfoSpace — standard TFO flex spacing container (row/column). Thin passthrough
// over NSpace (supports `vertical`, `align`, `justify`, `wrap`, `size` via $attrs).
import { NSpace } from "naive-ui";
defineOptions({ inheritAttrs: false });
</script>

<template>
  <NSpace class="tfo-space" v-bind="$attrs">
    <slot />
  </NSpace>
</template>
