<script setup lang="ts">
// TfoStatCardClassicSmall — the compact ("small") form of TfoStatCardClassic.
// A thin wrapper that forwards every prop and the `spark` slot to
// TfoStatCardClassic with size="small", so the two share one implementation,
// one stylesheet and the full theme × graph × tone API.
import { computed, useAttrs } from "vue";
import TfoStatCardClassic from "./TfoStatCardClassic.vue";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
// Merge the forced size with the pass-through attrs. Cast to `any` so the
// wrapper does not re-declare TfoStatCardClassic's full prop surface just to
// satisfy the required `value` prop (callers supply it as an attr).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const forwarded = computed<any>(() => ({ ...attrs, size: "small" }));
</script>

<template>
  <TfoStatCardClassic v-bind="forwarded">
    <template v-if="$slots.spark" #spark><slot name="spark" /></template>
  </TfoStatCardClassic>
</template>
