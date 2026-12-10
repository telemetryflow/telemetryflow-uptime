<script setup lang="ts">
// TfoInput — text/email/password/number input with optional leading/trailing icons.
interface Props {
  modelValue?: string | number
  type?: string
  placeholder?: string
  icon?: string
  iconRight?: string
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  autocomplete?: string
}
const props = withDefaults(defineProps<Props>(), { type: 'text' })

const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: []
}>()

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}
function onEnter() {
  emit('submit')
}
</script>

<template>
  <div class="tfo-input-wrap" :class="{ 'has-icon-left': icon, 'has-icon-right': iconRight }">
    <TfoIcon v-if="icon" :icon="icon" :size="14" class="leading-icon" />
    <input
      class="tfo-input"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :autocomplete="autocomplete"
      @input="onInput"
      @keydown.enter="onEnter"
    />
    <TfoIcon v-if="iconRight" :icon="iconRight" :size="14" class="trailing-icon" />
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-input.scss"></style>
