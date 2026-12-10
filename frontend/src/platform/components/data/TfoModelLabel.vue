<script setup lang="ts">
/**
 * TfoModelLabel — GLOBAL standard for rendering an LLM model name with its
 * OFFICIAL provider icon as a colorful, readable badge.
 *
 * Single source of truth for "[provider icon] model_name" everywhere (playground
 * results, model-comparison tables, run-metrics, span evidence, completion popup).
 * Icon + brand color come from PROVIDER_TYPES (src/types/llm.ts), keyed by the
 * provider TYPE (anthropic / openai / google / …) — never by model-name prefix.
 * The badge is tinted with the brand color but the model name stays in the normal
 * text color so it is always clearly legible (per the "font harus jelas" rule).
 */
import { computed } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { PROVIDER_TYPES, type ProviderType } from "@/types/llm";

interface Props {
  /** Model name / id, e.g. "claude-opus-5". */
  model?: string | null;
  /** Provider type key (anthropic/openai/google/…) for the official icon + color. */
  provider?: string | null;
  /** Render as a tinted pill badge (default) or inline (icon + text only). */
  badge?: boolean;
  /** Monospace the model name (default true). */
  mono?: boolean;
  /** Icon size in px. */
  size?: number;
  /** Large variant: 38px min-height (global TFO label height) for headers. */
  large?: boolean;
}
const props = withDefaults(defineProps<Props>(), {
  model: "",
  provider: "",
  badge: true,
  mono: true,
  size: 14,
  large: false,
});

const meta = computed(
  () => PROVIDER_TYPES[(props.provider || "") as ProviderType] ?? undefined,
);
const icon = computed(() => meta.value?.icon || "carbon:machine-learning-model");
const color = computed(() => meta.value?.color || "var(--text-secondary, #8a8a8a)");
</script>

<template>
  <span
    class="tfo-model-label"
    :class="{ 'is-badge': badge, 'is-large': large }"
    :style="{ '--model-color': color }"
    :title="model || undefined"
  >
    <TfoIcon :icon="icon" :size="size" class="tfo-model-label__icon" />
    <span class="tfo-model-label__name" :class="{ 'is-mono': mono }">{{ model }}</span>
  </span>
</template>

<style scoped src="@/platform/styles/components/_tfo-model-label.scss"></style>
