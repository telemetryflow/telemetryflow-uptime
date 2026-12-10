<script setup lang="ts">
// IncidentAiChatbox — inline AI assistant inside the Incident detail panel's
// RCA section. Seeds the LLM store context (contextType 'alerts', contextId
// = incident id) so backend queries scope to THIS incident, prefills an
// analysis prompt, and renders the shared ChatSurface (same store/api as the
// Ask TFO-Assistant page — single implementation).
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useLLMStore } from "@/store";
import { useMessage as useNaiveMessage } from "naive-ui";
import { alertingApi } from "@/api/alerting";
import { TfoButton, TfoIcon, TfoBadge } from "@/platform";
import ChatSurface from "@/components/llm/ChatSurface.vue";

const props = withDefaults(defineProps<{
  incidentId: string;
  incidentTitle: string;
  /** Gap above the chatbox (px) — tightens the space under the section title. */
  marginTop?: number;
}>(), {
  marginTop: 8,
});

const { t } = useI18n();
const llmStore = useLLMStore();

const emit = defineEmits<{ saved: [] }>();

const expanded = ref(false);
const saving = ref(false);
const message = useNaiveMessage();

/**
 * Save the current AI conversation as a Root Cause Analysis (RCA) report:
 * collects ALL user+assistant messages into a readable transcript so the
 * report preserves the full investigation, not just the last answer.
 */
async function saveAsRcaReport() {
  if (saving.value || !llmStore.displayMessages.length) return;
  saving.value = true;
  try {
    const transcript = llmStore.displayMessages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) =>
        m.role === "user"
          ? `## Question\n${m.content}`
          : `## AI Analysis\n${m.content}`,
      )
      .join("\n\n---\n\n");
    const header = `# Root Cause Analysis (RCA)\n\n**Incident:** ${props.incidentTitle}\n**Source:** AI Assistant conversation\n\n---\n\n`;
    const saved = await alertingApi.saveChatRca(
      props.incidentId,
      header + transcript,
      "tfo-assistant-chat",
    );
    if (saved) {
      message.success(t("operations.incidents.ai.saved"));
      emit("saved");
    } else {
      message.error(t("operations.incidents.ai.saveFailed"));
    }
  } finally {
    saving.value = false;
  }
}

// Seed prompts — one click sends a targeted analysis question.
const promptSuggestions = computed(() => [
  t("operations.incidents.ai.prompts.rootCause"),
  t("operations.incidents.ai.prompts.impact"),
  t("operations.incidents.ai.prompts.patterns"),
]);

/** Previous context to restore when the chatbox collapses. */
let prevContext: { type: string; id?: string } | null = null;

function openChatbox() {
  expanded.value = true;
  // Scope the conversation to this incident: contextType 'alerts' +
  // contextId — the backend PromptBuilder resolves the incident context.
  llmStore.setContext("alerts", props.incidentId);
}

function closeChatbox() {
  expanded.value = false;
  if (prevContext) {
    llmStore.setContext(prevContext.type as never, prevContext.id);
  }
}

function sendPrompt(prompt: string) {
  openChatbox();
  llmStore.sendMessageStream(prompt);
}

onMounted(() => {
  // Capture current context so collapsing restores it.
  prevContext = {
    type: llmStore.currentContext,
    id: llmStore.currentContextId,
  };
});

onUnmounted(() => {
  if (prevContext) {
    llmStore.setContext(prevContext.type as never, prevContext.id);
  }
});
</script>

<template>
  <div class="incident-ai-chatbox">
    <!-- Collapsed: entry card with suggested prompts -->
    <template v-if="!expanded">
      <div class="ai-entry">
        <div class="ai-entry__head">
          <div class="ai-entry__title">
            <TfoIcon icon="carbon:ai-status" :size="16" />
            <span>{{ t('operations.incidents.ai.title') }}</span>
          </div>
          <TfoBadge variant="info">
            {{ t('operations.incidents.ai.badge') }}
          </TfoBadge>
        </div>
        <p class="ai-entry__hint">
          {{ t('operations.incidents.ai.hint', { title: incidentTitle }) }}
        </p>
        <div class="ai-entry__actions">
          <TfoButton
            v-for="p in promptSuggestions"
            :key="p"
            variant="secondary"
            size="sm"
            @click="sendPrompt(p)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:chat" :size="14" />
            </template>
            {{ p }}
          </TfoButton>
          <TfoButton
            variant="primary"
            size="sm"
            @click="openChatbox"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:chat-bot" :size="14" />
            </template>
            {{ t('operations.incidents.ai.openChat') }}
          </TfoButton>
        </div>
      </div>
    </template>

    <!-- Expanded: full chat surface scoped to the incident -->
    <div
      v-else
      class="ai-chat"
    >
      <div class="ai-chat__head">
        <div class="ai-chat__title">
          <TfoIcon icon="carbon:ai-status" :size="16" />
          <span>{{ t('operations.incidents.ai.chatTitle') }}</span>
          <TfoBadge variant="info">
            incident {{ incidentId.slice(0, 8) }}
          </TfoBadge>
        </div>
        <TfoButton
          variant="primary"
          size="sm"
          :loading="saving"
          :disabled="!llmStore.displayMessages.length"
          @click="saveAsRcaReport"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:save" :size="14" />
          </template>
          {{ t('operations.incidents.ai.saveAsRca') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          icon-only
          :aria-label="t('common.close')"
          :title="t('common.close')"
          @click="closeChatbox"
        >
          <TfoIcon icon="carbon:close" :size="16" />
        </TfoButton>
      </div>
      <div class="ai-chat__surface">
        <ChatSurface />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.incident-ai-chatbox {
  margin-top: v-bind("marginTop + 'px'");
  margin-bottom: 8px;
}

.ai-entry {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  &__hint {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--text-tertiary);
    line-height: 1.5;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
}

.ai-chat {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  overflow: hidden;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-section-head, rgba(30, 41, 59, 0.65));
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  &__surface {
    // Fixed-height host, NO outer scroll: ChatSurface is a flex column and
    // its __messages region scrolls INTERNALLY (flex:1 + overflow-y:auto)
    // — the toolbar/input stay pinned, only the conversation scrolls.
    height: 460px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}
</style>
