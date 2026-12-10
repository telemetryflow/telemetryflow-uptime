<script setup lang="ts">
/**
 * PlaygroundControls — the "Prompt & Models" section. Keeps the Compare-N-models
 * behaviour, and adds AI-Assistant-style workspace capabilities (a SEPARATE
 * space from Ask-TFO-Assistant): multi-tab (TfoWorkspaceTabs), per-tab context
 * tagging (shared ContextTagPicker), run history + Markdown/JSON export
 * (toolbar). The prompt/model composer stays TfoPromptComposer.
 */
import { computed, h } from "vue";
import type { SelectOption } from "naive-ui";
import { NDropdown, NTooltip } from "naive-ui";
import { useI18n } from "vue-i18n";
import {
  TfoFilterSection,
  TfoPromptComposer,
  TfoWorkspaceTabs,
  TfoButton,
  TfoIcon,
} from "@/platform";
import ContextTagPicker from "@/components/llm/ContextTagPicker.vue";
import type { ContextType } from "@/types/llm";
import {
  PLAYGROUND_MAX_MODELS,
  type PlaygroundTab,
  type PlaygroundHistoryEntry,
} from "../usePlayground";

const { t } = useI18n();

const props = defineProps<{
  prompt: string;
  selectedProviderIds: string[];
  contexts: ContextType[];
  providerOptions: SelectOption[];
  contextOptions: unknown[];
  providersLoading?: boolean;
  running?: boolean;
  canRun?: boolean;
  hasRun?: boolean;
  tabs: PlaygroundTab[];
  activeTabId: string;
  history: PlaygroundHistoryEntry[];
}>();

const emit = defineEmits<{
  "update:prompt": [v: string];
  "update:selectedProviderIds": [v: string[]];
  "update:contexts": [v: ContextType[]];
  run: [];
  "new-tab": [];
  "select-tab": [id: string];
  "close-tab": [id: string];
  "restore-history": [id: string];
  "clear-history": [];
  "export-markdown": [];
  "export-json": [];
  "export-doc": [];
  "export-rtf": [];
}>();

const tabStrip = computed(() =>
  props.tabs.map((tb) => ({ id: tb.id, title: tb.title })),
);

// History dropdown options (newest first) + a trailing "clear all".
const historyOptions = computed(() => {
  if (!props.history.length) {
    return [{ key: "__empty", label: t("aiObsPlayground.history.empty"), disabled: true }];
  }
  const items = props.history.map((h) => ({
    key: h.id,
    label: `${h.title} · ${new Date(h.at).toLocaleString()}`,
  }));
  return [
    ...items,
    { key: "__divider", type: "divider" as const },
    { key: "__clear", label: t("aiObsPlayground.history.clear") },
  ];
});

const exportOptions = computed(() => [
  { key: "markdown", label: t("aiObsPlayground.export.markdown"), icon: () => iconNode("carbon:document") },
  { key: "doc", label: t("aiObsPlayground.export.doc"), icon: () => iconNode("carbon:document-word-processor") },
  { key: "rtf", label: t("aiObsPlayground.export.rtf"), icon: () => iconNode("carbon:document-blank") },
  { key: "json", label: t("aiObsPlayground.export.json"), icon: () => iconNode("carbon:code") },
]);

function iconNode(icon: string) {
  return h(TfoIcon, { icon, size: 16 });
}

function onHistorySelect(key: string) {
  if (key === "__clear") emit("clear-history");
  else if (key !== "__empty" && key !== "__divider") emit("restore-history", key);
}
function onExportSelect(key: string) {
  if (key === "markdown") emit("export-markdown");
  else if (key === "doc") emit("export-doc");
  else if (key === "rtf") emit("export-rtf");
  else if (key === "json") emit("export-json");
}
</script>

<template>
  <TfoFilterSection :title="t('aiObsPlayground.controls.title')" icon="settings-adjust">
    <template #actions>
      <NDropdown
        trigger="click"
        :options="historyOptions"
        @select="onHistorySelect"
      >
        <TfoButton variant="ghost" size="sm">
          <template #icon-left><TfoIcon icon="carbon:recently-viewed" /></template>
          {{ t("aiObsPlayground.history.button") }}
        </TfoButton>
      </NDropdown>
      <NDropdown
        trigger="click"
        :options="exportOptions"
        :disabled="!hasRun"
        @select="onExportSelect"
      >
        <TfoButton variant="ghost" size="sm" :disabled="!hasRun">
          <template #icon-left><TfoIcon icon="carbon:download" /></template>
          {{ t("aiObsPlayground.export.button") }}
        </TfoButton>
      </NDropdown>
    </template>

    <div class="filter-row filter-row--stack">
      <!-- Workspace tabs (own isolated state, separate from AI-Assistant) -->
      <TfoWorkspaceTabs
        :tabs="tabStrip"
        :active-id="activeTabId"
        :new-label="t('aiObsPlayground.tabs.new')"
        @select="(id) => emit('select-tab', id)"
        @close="(id) => emit('close-tab', id)"
        @new="emit('new-tab')"
      />

      <!-- Context selector: Observability catalogue + general (shared picker) -->
      <div class="playground-context-row">
        <NTooltip>
          <template #trigger>
            <span class="playground-context-row__label">
              <TfoIcon icon="carbon:tag" :size="14" />
              {{ t("aiObsPlayground.controls.contextLabel") }}
            </span>
          </template>
          {{ t("aiObsPlayground.controls.contextHint") }}
        </NTooltip>
        <ContextTagPicker
          :model-value="contexts"
          @update:model-value="(v: ContextType[]) => emit('update:contexts', v)"
        />
      </div>

      <!-- Prompt + models composer (Compare-N behaviour unchanged) -->
      <TfoPromptComposer
        :prompt="prompt"
        :models="selectedProviderIds"
        :model-options="providerOptions"
        :models-loading="providersLoading"
        :running="running"
        :can-run="canRun"
        :models-label="t('aiObsPlayground.controls.modelsLabel')"
        :models-placeholder="t('aiObsPlayground.controls.modelsPlaceholder')"
        :max-models="PLAYGROUND_MAX_MODELS"
        :max-models-hint="t('aiObsPlayground.controls.maxModelsHint', { max: PLAYGROUND_MAX_MODELS })"
        :prompt-placeholder="t('aiObsPlayground.controls.promptPlaceholder')"
        :run-label="t('aiObsPlayground.controls.run')"
        :hint="t('aiObsPlayground.controls.hint')"
        @update:prompt="(v) => emit('update:prompt', v)"
        @update:models="(v) => emit('update:selectedProviderIds', v)"
        @run="emit('run')"
      />
    </div>
  </TfoFilterSection>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-obs/playground-controls.scss"></style>
