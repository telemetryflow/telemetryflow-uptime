<script setup lang="ts">
// TfoForm — standard TFO form. Thin wrapper over NForm that forwards all attrs
// (:model, :rules, label-placement, label-width, …) and re-exposes validate /
// restoreValidation so callers can validate via a template ref exactly like NForm.
import { ref } from "vue";
import { NForm, type FormInst } from "naive-ui";

defineOptions({ inheritAttrs: false });

const formRef = ref<FormInst | null>(null);

defineExpose({
  validate: (...args: Parameters<FormInst["validate"]>) =>
    formRef.value?.validate(...args),
  restoreValidation: () => formRef.value?.restoreValidation(),
});
</script>

<template>
  <NForm ref="formRef" class="tfo-form" v-bind="$attrs">
    <slot />
  </NForm>
</template>
