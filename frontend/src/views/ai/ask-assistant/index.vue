<script setup lang="ts">
// Ask TFO-Assistant — standalone chat page. Reuses the shared <ChatSurface>
// (same store/api/picker as the floating overlay) and surfaces the multi-context
// tag picker prominently at the top. All styling lives in
// src/platform/styles/components/_tfo-ask-assistant.scss (no SFC styles).
import { onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { useLLMStore } from "@/store";
import ChatSurface from "@/components/llm/ChatSurface.vue";
import ContextTagPicker from "@/components/llm/ContextTagPicker.vue";

const { t } = useI18n();
const llmStore = useLLMStore();
const { selectedContexts } = storeToRefs(llmStore);

// sendMessageStream uses currentContext as the conversation's primary
// contextType; contextTypes[] carries the full multi-select. Seed the primary
// context from the first tagged context (fallback 'dashboard') since this page's
// layout does not auto-detect a route context.
function seedPrimaryContext() {
  llmStore.setContext(selectedContexts.value[0] ?? "dashboard");
}

onMounted(seedPrimaryContext);
watch(selectedContexts, seedPrimaryContext, { deep: true });
</script>

<template>
  <div class="ask-assistant">
    <TfoPageHeader
      :title="t('ai.askAssistant.title')"
      icon="carbon:chat"
      :subtitle="t('ai.askAssistant.subtitle')"
    />

    <TfoCard>
      <div class="ask-assistant__picker">
        <span class="ask-assistant__picker-label">{{ t('ai.askAssistant.picker.label') }}</span>
        <ContextTagPicker v-model="selectedContexts" />
        <span class="ask-assistant__picker-hint">
          {{ t('ai.askAssistant.picker.hint') }}
        </span>
      </div>
    </TfoCard>

    <div class="ask-assistant__surface">
      <ChatSurface />
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-ask-assistant.scss"></style>
