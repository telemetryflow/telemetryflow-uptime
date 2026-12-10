<script setup lang="ts">
import { ref, computed, watch, nextTick } from "vue";

const props = withDefaults(defineProps<{
  modelValue?: string;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  hasError?: boolean;
}>(), {
  modelValue: "",
  placeholder: "",
  rows: 7,
  disabled: false,
  hasError: false,
});

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const textareaRef = ref<HTMLTextAreaElement | null>(null);
const gutterRef = ref<HTMLDivElement | null>(null);

const lines = computed(() => {
  const raw = props.modelValue || "";
  const count = raw.split("\n").length;
  return Array.from({ length: Math.max(count, 1) }, (_, i) => i + 1);
});

function onInput(e: Event) {
  const val = (e.target as HTMLTextAreaElement).value;
  emit("update:modelValue", val);
}

function syncScroll() {
  if (textareaRef.value && gutterRef.value) {
    gutterRef.value.scrollTop = textareaRef.value.scrollTop;
  }
}

watch(() => props.modelValue, async () => {
  await nextTick();
  syncScroll();
});
</script>

<template>
  <div
    class="tfo-code-input"
    :class="{ 'tfo-code-input--error': hasError, 'tfo-code-input--disabled': disabled }"
  >
    <!-- Line number gutter -->
    <div
      ref="gutterRef"
      class="tfo-code-input__gutter"
      aria-hidden="true"
    >
      <span
        v-for="n in lines"
        :key="n"
        class="tfo-code-input__lineno"
      >{{ n }}</span>
    </div>

    <!-- Editable textarea -->
    <textarea
      ref="textareaRef"
      :value="modelValue"
      :placeholder="placeholder"
      :rows="rows"
      :disabled="disabled"
      class="tfo-code-input__textarea"
      spellcheck="false"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      @input="onInput"
      @scroll="syncScroll"
    />
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-code-input.scss"></style>
