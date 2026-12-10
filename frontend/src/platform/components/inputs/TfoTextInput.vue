<script setup lang="ts">
// TfoTextInput — standard TFO text input for FORMS. Thin wrapper over naive's
// NInput (v-model:value + full attr/slot passthrough) so it integrates with
// NForm/TfoForm validation (blur/input triggers, password toggle, clearable).
// NOTE: distinct from TfoInput, which is a lightweight native <input> used for
// search/auth fields outside naive forms.
import { NInput } from "naive-ui";
defineProps<{ value?: string | null }>();
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ "update:value": [v: string] }>();
</script>

<template>
  <NInput
    class="tfo-text-input"
    :value="value ?? undefined"
    v-bind="$attrs"
    @update:value="(v: string) => emit('update:value', v)"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps" :key="name">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </NInput>
</template>
