<script setup lang="ts">
// TfoDatePicker — standard TFO date picker. Thin wrapper over NDatePicker that
// works with a STRING v-model (default format `yyyy-MM-dd`) via naive's
// formatted-value API, so callers bind a plain date string instead of a
// timestamp. Use instead of a bare text input for any date field.
import { NDatePicker } from "naive-ui";

type DateValue = string | [string, string] | null;

withDefaults(
  defineProps<{
    /** Current value as a formatted date string, or a [from,to] pair for range types. */
    value?: DateValue;
    /** Date format for the string value + display. */
    valueFormat?: string;
    placeholder?: string;
    /** NDatePicker type: date | datetime | daterange | datetimerange | month | year. */
    type?: "date" | "datetime" | "daterange" | "datetimerange" | "month" | "year";
  }>(),
  { value: null, valueFormat: "yyyy-MM-dd", placeholder: "", type: "date" },
);
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:value": [v: DateValue] }>();
</script>

<template>
  <NDatePicker
    class="tfo-date-picker"
    :type="type"
    clearable
    :formatted-value="value ?? null"
    :value-format="valueFormat"
    :placeholder="placeholder"
    v-bind="$attrs"
    @update:formatted-value="(v: DateValue) => emit('update:value', v)"
  >
    <template
      v-for="(_, name) in $slots"
      #[name]="slotProps"
      :key="name"
    >
      <slot
        :name="name"
        v-bind="slotProps ?? {}"
      />
    </template>
  </NDatePicker>
</template>
