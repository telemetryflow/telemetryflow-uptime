<script setup lang="ts">
// TfoSelect — the STANDARD TFO select / dropdown (single + multi). Thin wrapper
// over NSelect (v-model:value + full attr/slot passthrough) so dropdown
// behavior, filtering and multi-select are preserved. Use this instead of a raw
// <NSelect> everywhere.
//
// GLOBAL MULTI-SELECT STANDARD (reference: Logs discover filters — service /
// level / source selects): a `multiple` select MUST stay compact and never grow
// to multiple rows of tags. When `multiple` is set and the caller does NOT
// provide its own `max-tag-count`, TfoSelect defaults it to "responsive" — tags
// that fit render inline, the rest collapse into a "+N" counter (exactly the
// Logs dropdown look). Callers that need a fixed cap still pass
// `:max-tag-count="1"` (single chip + "+N") and it is respected.
import { computed, useAttrs } from "vue";
import { NSelect } from "naive-ui";
import type { SelectOption } from "naive-ui";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
defineProps<{ value?: any; options?: SelectOption[] }>();
defineOptions({ inheritAttrs: false });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const emit = defineEmits<{ "update:value": [v: any] }>();

const attrs = useAttrs();

const isMultiple = computed(() => {
  const m = attrs.multiple as unknown;
  // boolean-present (`multiple`) arrives as "" ; `:multiple="true"` as true
  return m === "" || m === true || m === "true";
});

const hasMaxTagCount = computed(
  () => "max-tag-count" in attrs || "maxTagCount" in attrs,
);

// Merge the compact default in without clobbering an explicit caller value.
const mergedAttrs = computed(() => {
  const next: Record<string, unknown> = { ...attrs };
  if (isMultiple.value && !hasMaxTagCount.value) {
    next["max-tag-count"] = "responsive";
  }
  return next;
});
</script>

<template>
  <NSelect
    class="tfo-select"
    :value="value"
    :options="options"
    v-bind="mergedAttrs"
    @update:value="(v: unknown) => emit('update:value', v)"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps" :key="name">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </NSelect>
</template>
