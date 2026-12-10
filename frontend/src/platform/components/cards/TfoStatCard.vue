<script setup lang="ts">
// TfoStatCard — the GLOBAL KPI tile used across every page. It is now a thin
// delegator to TfoStatCardClassic so the whole app is theme-aware from a single
// source: the app-wide theme config drives the look (default `hero-number`),
// and the original TfoStatCard appearance is preserved as the `classic` /
// `default` theme. Its public API is unchanged — all of TfoStatCard's props
// (label/title/value/icon/accent/size/delta/deltaLabel/valueColor/format) are a
// subset of TfoStatCardClassic's, so they forward through untouched, and the
// `spark` slot is passed along. Callers may additionally pass the new theming
// props (theme/graph/feature/tone/status/severity/priority/logLevel/...) and
// they flow straight through to TfoStatCardClassic.
import { computed, useAttrs } from 'vue'
import TfoStatCardClassic from './TfoStatCardClassic.vue'

defineOptions({ inheritAttrs: false })

const attrs = useAttrs()
// Forward every prop/attr as-is. Cast to `any` so this wrapper does not have to
// re-declare TfoStatCardClassic's full (required `value`) prop surface.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const forwarded = computed<any>(() => ({ ...attrs }))
</script>

<template>
  <TfoStatCardClassic v-bind="forwarded">
    <template v-if="$slots.spark" #spark><slot name="spark" /></template>
  </TfoStatCardClassic>
</template>
