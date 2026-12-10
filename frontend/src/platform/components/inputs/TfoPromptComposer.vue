<script setup lang="ts">
/**
 * TfoPromptComposer — a chatbox-style prompt composer that mirrors the
 * "Ask TFO-Assistant" chat input (ChatSurface). A rounded surface holds an
 * inline model picker (multi-select chips), an auto-growing prompt textarea, and
 * a gradient send/run affordance. Enter runs, Shift+Enter inserts a newline —
 * matching RichTextInput's submit behavior. Presentational only: state is owned
 * by the caller via v-model:prompt / v-model:models + a `run` event.
 */
import { computed, h } from "vue";
import type { SelectOption } from "naive-ui";
import { NTooltip } from "naive-ui";
import TfoSelect from "./TfoSelect.vue";
import TfoIcon from "../icons/TfoIcon.vue";
// Reuse the SAME rich composer as the "Ask TFO-Assistant" chat box
// (markdown toolbar + auto-growing textarea + Enter-to-run) so the Playground
// prompt input matches the existing chatbox design 1:1.
import RichTextInput from "@/components/llm/RichTextInput.vue";

const props = withDefaults(
  defineProps<{
    /** The prompt text (v-model:prompt). */
    prompt: string;
    /** Selected model/provider ids (v-model:models). Multi-select. */
    models: string[];
    /** Model options sourced from the BYOLLM catalog. */
    modelOptions: SelectOption[];
    modelsLoading?: boolean;
    /** In-flight run — disables input + spins the send button. */
    running?: boolean;
    /** Whether the run action is allowed (prompt + ≥1 model). */
    canRun?: boolean;
    promptPlaceholder?: string;
    modelsPlaceholder?: string;
    modelsLabel?: string;
    /** Send-button tooltip. */
    runLabel?: string;
    /** Hint text under the composer (Enter to run / Shift+Enter for newline). */
    hint?: string;
    maxTagCount?: number;
    /** Max selectable models (mirrors the backend cap). 0/undefined = no limit. */
    maxModels?: number;
    /** Message shown when the model cap is reached (i18n from the caller). */
    maxModelsHint?: string;
  }>(),
  {
    modelsLoading: false,
    running: false,
    canRun: false,
    promptPlaceholder: "",
    modelsPlaceholder: "",
    modelsLabel: "",
    runLabel: "",
    hint: "",
    maxTagCount: 4,
    maxModels: 0,
    maxModelsHint: "",
  },
);

const emit = defineEmits<{
  "update:prompt": [v: string];
  "update:models": [v: string[]];
  run: [];
}>();

const selectedCount = computed(() => props.models.length);
const atModelLimit = computed(
  () => props.maxModels > 0 && props.models.length >= props.maxModels,
);

// When the model cap is reached, disable the not-yet-selected options so the
// user cannot add a 9th (the backend rejects > maxModels with a 400). Already
// selected options stay enabled so they can still be de-selected.
const limitedModelOptions = computed<SelectOption[]>(() => {
  if (!atModelLimit.value) return props.modelOptions;
  const selected = new Set(props.models);
  return props.modelOptions.map((o) =>
    selected.has(o.value as string) ? o : { ...o, disabled: true },
  );
});

// Safety clamp: if a selection somehow exceeds the cap, keep only the first N.
function onModelsUpdate(v: string[]) {
  const next =
    props.maxModels > 0 && v.length > props.maxModels
      ? v.slice(0, props.maxModels)
      : v;
  emit("update:models", next);
}

function tryRun() {
  if (props.canRun && !props.running) emit("run");
}

// Render the official provider icon (option.icon) next to each model label — in
// both the dropdown options and the selected chips.
function renderModelLabel(option: Record<string, unknown>) {
  return h("div", { style: "display:flex;align-items:center;gap:8px" }, [
    option.icon ? h(TfoIcon, { icon: option.icon as string, size: 16 }) : null,
    h("span", String(option.label ?? "")),
  ]);
}
function renderModelTag({ option }: { option: Record<string, unknown> }) {
  return renderModelLabel(option);
}
</script>

<template>
  <div class="tfo-prompt-composer">
    <!-- Inline model picker (multi-select) — sits above the input like the
         chatbox context picker; Playground compares multiple models. -->
    <div class="tfo-prompt-composer__picker">
      <span v-if="modelsLabel" class="tfo-prompt-composer__picker-label">
        <TfoIcon icon="carbon:machine-learning-model" :size="14" />
        {{ modelsLabel }}
      </span>
      <TfoSelect
        class="tfo-prompt-composer__picker-select"
        multiple
        filterable
        clearable
        :max-tag-count="maxTagCount"
        :value="models"
        :options="limitedModelOptions"
        :loading="modelsLoading"
        :placeholder="modelsPlaceholder"
        :render-label="renderModelLabel"
        :render-tag="renderModelTag"
        @update:value="onModelsUpdate"
      />
      <span
        v-if="maxModels > 0 && atModelLimit && maxModelsHint"
        class="tfo-prompt-composer__picker-limit"
      >
        <TfoIcon icon="carbon:warning-alt" :size="12" />
        {{ maxModelsHint }}
      </span>
    </div>

    <!-- Prompt input: the SAME rich composer as the Ask-Assistant chat box
         (markdown toolbar + auto-growing textarea, Enter-to-run). Rendered
         FULL-WIDTH — the send affordance lives in the footer row below so the
         toolbar + textarea never get clipped by a side button. -->
    <div class="tfo-prompt-composer__field">
      <RichTextInput
        :model-value="prompt"
        :placeholder="promptPlaceholder"
        :disabled="running"
        :min-height="120"
        :max-height="360"
        resizable
        @update:model-value="(v: string) => emit('update:prompt', v)"
        @submit="tryRun"
      />
    </div>

    <!-- Footer row: hint (Enter to run) on the left; selected-model count +
         gradient send/run button on the right. -->
    <div class="tfo-prompt-composer__meta">
      <span v-if="hint" class="tfo-prompt-composer__hint">
        <TfoIcon icon="carbon:keyboard" :size="12" />
        {{ hint }}
      </span>
      <div class="tfo-prompt-composer__meta-right">
        <span
          class="tfo-prompt-composer__count"
          :class="{ 'tfo-prompt-composer__count--limit': atModelLimit }"
        >
          <TfoIcon icon="carbon:compare" :size="12" />
          <strong>{{ selectedCount }}</strong>
          <span v-if="maxModels > 0" class="tfo-prompt-composer__count-max"
            >/ {{ maxModels }}</span
          >
        </span>
        <NTooltip>
          <template #trigger>
            <button
              type="button"
              class="tfo-prompt-composer__send-btn"
              :disabled="!canRun || running"
              @click="tryRun"
            >
              <TfoIcon
                :icon="running ? 'carbon:circle-dash' : 'carbon:send'"
                :size="18"
                color="white"
                :class="{ 'tfo-prompt-composer__send-spin': running }"
              />
            </button>
          </template>
          {{ runLabel }}
        </NTooltip>
      </div>
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-prompt-composer.scss"></style>
