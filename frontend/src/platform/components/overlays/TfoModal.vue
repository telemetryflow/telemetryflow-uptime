<script setup lang="ts">
// TfoModal — standard TFO modal dialog. Thin wrapper over NModal that supports
// BOTH naive presets so it can replace every raw <NModal>:
//   preset="card"   (default) → titled card with a footer #action slot (forms).
//   preset="dialog"           → confirm/alert dialog with positive/negative
//                               buttons (positiveText/negativeText + click events).
// naive's overlay/focus-trap/animation behavior is preserved; extra attrs pass
// through via v-bind="$attrs".
import { NModal } from "naive-ui";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** v-model:show — open state. */
    show: boolean;
    /** 'card' (form modal, default) | 'dialog' (confirm/alert). */
    preset?: "card" | "dialog";
    title?: string;
    icon?: string;
    /** Dialog width (number → px). */
    width?: string | number;
    /** dialog preset only: */
    positiveText?: string;
    negativeText?: string;
    showIcon?: boolean;
  }>(),
  { preset: "card", width: 600, showIcon: false },
);

const emit = defineEmits<{
  "update:show": [v: boolean];
  close: [];
  "positive-click": [];
  "negative-click": [];
}>();

const widthStyle = () =>
  typeof props.width === "number" ? `${props.width}px` : props.width;
</script>

<template>
  <NModal
    :show="show"
    :preset="preset"
    :title="title"
    :show-icon="showIcon"
    :positive-text="positiveText"
    :negative-text="negativeText"
    :style="{ width: widthStyle() }"
    class="tfo-modal"
    v-bind="$attrs"
    @update:show="(v: boolean) => emit('update:show', v)"
    @close="emit('close')"
    @positive-click="emit('positive-click')"
    @negative-click="emit('negative-click')"
  >
    <template v-if="$slots.header" #header>
      <slot name="header" />
    </template>
    <template v-if="$slots['header-extra']" #header-extra>
      <slot name="header-extra" />
    </template>
    <slot />
    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
    <template v-if="$slots.action" #action>
      <slot name="action" />
    </template>
  </NModal>
</template>
