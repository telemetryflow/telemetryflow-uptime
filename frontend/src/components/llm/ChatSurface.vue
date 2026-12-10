<template>
  <div class="chat-surface">
    <!-- Toolbar: history / new conversation / export -->
    <div v-if="hasDefaultProvider" class="chat-surface__toolbar">
      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            @click="historyPanelOpen = !historyPanelOpen"
          >
            <TfoIcon icon="ion:time-outline" :size="16" />
          </TfoButton>
        </template>
        {{ historyPanelOpen ? 'Hide history' : 'Chat history' }}
      </n-tooltip>
      <n-tooltip>
        <template #trigger>
          <TfoButton variant="ghost" size="sm" @click="startNewConversation">
            <TfoIcon icon="ion:create-outline" :size="16" />
          </TfoButton>
        </template>
        New conversation (clears this tab)
      </n-tooltip>
      <NDropdown
        trigger="click"
        :options="exportMenuOptions"
        :disabled="!activeConversation || displayMessages.length === 0"
        @select="onExportSelect"
      >
        <n-tooltip>
          <template #trigger>
            <TfoButton
              variant="ghost"
              size="sm"
              :disabled="!activeConversation || displayMessages.length === 0"
            >
              <TfoIcon icon="ion:download-outline" :size="16" />
            </TfoButton>
          </template>
          Export chat (Markdown / Word)
        </n-tooltip>
      </NDropdown>
      <span class="chat-surface__toolbar-spacer" />
      <TfoBadge v-if="currentContext">
        {{ CONTEXT_TYPES[currentContext]?.label || currentContext }}
      </TfoBadge>
    </div>

    <!-- Tab Bar -->
    <div
      v-if="hasDefaultProvider && chatTabs.length > 0"
      class="chat-surface__tabs"
    >
      <div
        v-for="tab in chatTabs"
        :key="tab.id"
        class="chat-surface__tab"
        :class="{ 'is-active': activeTabId === tab.id }"
        @click="handleSwitchTab(tab.id)"
      >
        <span class="chat-surface__tab-title" :title="tab.title">{{ tab.title }}</span>
        <TfoIcon
          v-if="chatTabs.length > 1 && !tab.isStreaming"
          icon="ion:close-outline"
          :size="14"
          class="chat-surface__tab-close"
          @click.stop="handleCloseTab(tab.id)"
        />
        <div
          v-if="tab.isStreaming"
          class="tfo-loader chat-surface__tab-loader"
        />
      </div>
      <!-- Add Tab Button -->
      <n-tooltip v-if="canCreateNewTab">
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            class="chat-surface__tab-add"
            @click="handleCreateNewTab"
          >
            <TfoIcon icon="ion:add-outline" :size="14" />
          </TfoButton>
        </template>
        New chat tab (max {{ maxTabs }})
      </n-tooltip>
    </div>

    <!-- No Provider Warning -->
    <div v-if="!hasDefaultProvider" class="chat-surface__no-provider">
      <TfoIcon icon="ion:settings-outline" :size="48" color="#9ca3af" />
      <h3 class="chat-surface__no-provider-title">No AI Provider Configured</h3>
      <p class="chat-surface__no-provider-text">
        Configure an LLM provider in Settings to start using AI insights.
      </p>
      <TfoButton
        variant="primary"
        class="chat-surface__no-provider-btn"
        @click="goToSettings"
      >
        Configure Provider
      </TfoButton>
    </div>

    <!-- Chat Content -->
    <template v-else>
      <div class="chat-surface__body">
        <!-- History panel (slide-in from left) -->
        <Transition name="history-slide">
          <ChatHistory
            v-if="historyPanelOpen"
            @close="historyPanelOpen = false"
          />
        </Transition>

        <!-- Chat main column -->
        <div class="chat-surface__main">
          <!-- Messages -->
          <div ref="messagesContainer" class="chat-surface__messages">
            <!-- Empty State -->
            <div v-if="displayMessages.length === 0" class="chat-surface__empty">
              <TfoIcon icon="ion:sparkles-outline" :size="48" color="#6366f1" />
              <h3 class="chat-surface__empty-title">
                Ask anything about your {{ CONTEXT_TYPES[currentContext]?.label?.toLowerCase() || 'data' }}
              </h3>
              <p class="chat-surface__empty-text">
                I can help analyze patterns, identify issues, and provide recommendations.
              </p>
              <div class="chat-surface__suggestions">
                <TfoButton
                  v-for="suggestion in suggestions"
                  :key="suggestion"
                  variant="secondary"
                  size="sm"
                  @click="sendQuickMessage(suggestion)"
                >
                  {{ suggestion }}
                </TfoButton>
              </div>
            </div>

            <!-- Message List -->
            <ChatMessage
              v-for="message in displayMessages"
              :key="message.id"
              :message="message"
            />
          </div>

          <!-- Attachment Preview -->
          <div v-if="attachments.length > 0" class="chat-surface__attachments">
            <div class="chat-surface__attachment-list">
              <div
                v-for="(attachment, index) in attachments"
                :key="index"
                class="chat-surface__attachment"
              >
                <!-- Image Preview -->
                <template v-if="attachment.type === 'image'">
                  <img
                    :src="attachment.preview"
                    :alt="attachment.name"
                    class="chat-surface__attachment-img"
                  />
                </template>
                <!-- File Preview -->
                <template v-else>
                  <div class="chat-surface__attachment-file">
                    <TfoIcon icon="ion:document-outline" :size="20" color="#6366f1" />
                    <span class="chat-surface__attachment-ext">
                      {{ attachment.name.split('.').pop()?.toUpperCase() }}
                    </span>
                  </div>
                </template>
                <!-- Remove Button -->
                <button
                  type="button"
                  class="chat-surface__attachment-remove"
                  @click="removeAttachment(index)"
                >
                  &times;
                </button>
                <!-- File Name Tooltip -->
                <n-tooltip>
                  <template #trigger>
                    <div class="chat-surface__attachment-hit" />
                  </template>
                  {{ attachment.name }} ({{ formatFileSize(attachment.size) }})
                </n-tooltip>
              </div>
            </div>
          </div>

          <!-- Input -->
          <div class="chat-surface__input">
            <!-- Context Tag Picker (multi-context fan-out) -->
            <div class="chat-surface__picker">
              <ContextTagPicker
                v-model="selectedContexts"
                :focus-signal="pickerFocusSignal"
              />
            </div>
            <!-- Rich Text Editor with Action Buttons -->
            <div class="chat-surface__input-row">
              <div class="chat-surface__input-field">
                <RichTextInput
                  v-model="inputMessage"
                  placeholder="Ask a question... (Markdown supported)"
                  :disabled="isStreaming"
                  :min-height="40"
                  :max-height="250"
                  :resizable="true"
                  @submit="handleSend"
                />
              </div>
              <!-- Action Buttons -->
              <div class="chat-surface__actions">
                <!-- Attachment Button -->
                <n-tooltip>
                  <template #trigger>
                    <button
                      type="button"
                      class="chat-surface__action-btn"
                      :disabled="isStreaming"
                      @click="triggerFileInput"
                    >
                      <TfoIcon icon="ion:attach-outline" :size="18" />
                    </button>
                  </template>
                  Attach file (txt, doc, docx, jpg, png)
                </n-tooltip>
                <input
                  ref="fileInputRef"
                  type="file"
                  multiple
                  accept=".txt,.doc,.docx,.jpg,.jpeg,.png"
                  class="chat-surface__hidden-file"
                  @change="handleFileSelect"
                />
                <!-- Send Button -->
                <n-tooltip>
                  <template #trigger>
                    <button
                      type="button"
                      class="chat-surface__send-btn"
                      :disabled="(!inputMessage.trim() && attachments.length === 0) || isStreaming"
                      @click="handleSend"
                    >
                      <TfoIcon icon="ion:send-outline" :size="18" color="white" />
                    </button>
                  </template>
                  Send message
                </n-tooltip>
              </div>
            </div>
            <div class="chat-surface__meta">
              <n-dropdown
                v-if="providers.length > 0"
                trigger="click"
                :options="providerOptions"
                :z-index="2147483647"
                :style="MODEL_MENU_STYLE"
                scrollable
                @select="(key: string) => handleProviderSelect(key)"
              >
                <span class="chat-surface__provider">
                  Using <strong>{{ defaultProvider?.name || 'Select provider' }}</strong> (<strong>{{ defaultProvider?.modelId || '-' }}</strong>)
                  <TfoIcon icon="ion:chevron-down-outline" :size="12" />
                </span>
              </n-dropdown>
              <span v-else class="chat-surface__provider-empty">No provider configured</span>
              <span v-if="isStreaming" class="chat-surface__generating">
                <div class="tfo-loader chat-surface__generating-loader" />
                Generating...
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, h } from "vue";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { NTooltip, NDropdown, useMessage } from "naive-ui";
import type { DropdownOption } from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { useLLMStore } from "@/store";
import { config } from "@/config";
import { downloadMarkdown, downloadWordDoc, downloadRtf } from "@/utils/chat-export";
import { CONTEXT_TYPES } from "@/types/llm";
import type { SendMessageAttachment } from "@/types/llm";
import ChatMessage from "./ChatMessage.vue";
import ChatHistory from "./ChatHistory.vue";
import RichTextInput from "./RichTextInput.vue";
import ContextTagPicker from "./ContextTagPicker.vue";

/**
 * ChatSurface — the shared chat body (toolbar + tabs + message list + input row
 * with the multi-context tag picker). Rendered by BOTH the standalone
 * "Ask TFO-Assistant" page and the floating overlay ChatBox so there is a single
 * implementation. All conversation state comes from the LLM Pinia store.
 */
const props = defineProps<{
  /** Bump to programmatically open + focus the context tag picker. */
  pickerFocusSignal?: number;
}>();

const router = useRouter();
const message = useMessage();
const llmStore = useLLMStore();

const {
  currentContext,
  defaultProvider,
  hasDefaultProvider,
  displayMessages,
  isStreaming,
  providers,
  chatTabs,
  activeTabId,
  canCreateNewTab,
  activeConversation,
  selectedContexts,
} = storeToRefs(llmStore);

const {
  startNewConversation,
  sendMessageStream,
  setDefaultProvider,
  loadProviders,
  loadDefaultProvider,
  createNewTab,
  switchTab,
  closeTab,
  initializeTabs,
  maxTabs,
  getDraft,
  setDraft,
  clearDraft,
} = llmStore;

// History panel state (owned by the surface, shared by page + overlay)
const historyPanelOpen = ref(false);

// Attachment state
interface Attachment {
  file: File;
  name: string;
  size: number;
  type: "image" | "document";
  preview?: string;
}

const attachments = ref<Attachment[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);

// Allowed file types
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png"];
const ALLOWED_DOC_TYPES = [
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_ATTACHMENTS = 5;

// Initialize LLM store on mount — fetch all providers so all show in the dropdown
onMounted(async () => {
  await loadProviders({ pageSize: config.limitDataMax });
  await loadDefaultProvider();
  initializeTabs();
});

// Cap the model dropdown height so ~5 models are visible before it scrolls,
// instead of rendering all ~100 providers as one very tall menu. The dropdown
// is teleported to <body> by naive-ui, so a scoped stylesheet cannot reach its
// menu; naive's own `style` prop (used with `scrollable`) is the supported way
// to size the scroll container. ~5 rows ≈ 5 × ~40px + the divider.
const MODEL_MENU_STYLE = { maxHeight: "220px" };

// Provider dropdown options
const providerOptions = computed<DropdownOption[]>(() => {
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name);

  const active = [...providers.value].filter((p) => p.isActive ?? true).sort(byName);
  const inactive = [...providers.value].filter((p) => !(p.isActive ?? true)).sort(byName);

  const toOption = (p: (typeof providers.value)[number]): DropdownOption => {
    const isActive = p.isActive ?? true;
    const isCurrent = p.id === defaultProvider.value?.id;
    const prefix = isCurrent ? "✓ " : "  ";
    const suffix = isActive ? "" : " (inactive)";
    return {
      label: `${prefix}${p.name} (${p.modelId})${suffix}`,
      key: p.id,
      disabled: !isActive,
    };
  };

  const options: DropdownOption[] = active.map(toOption);
  if (inactive.length > 0) {
    // Dashed separator + "Inactive" caption between the active and inactive
    // groups. A render option is used (not naive's solid `type: 'divider'`) so
    // the separator can be dashed; the menu is teleported so its style must be
    // inline here rather than in the scoped stylesheet.
    options.push({
      key: "divider-inactive",
      type: "render",
      render: () =>
        h(
          "div",
          {
            style:
              "margin:6px 12px 2px;padding-top:6px;border-top:1px dashed var(--border, #d1d5db);font-size:10px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-muted, #9ca3af);",
          },
          "Inactive",
        ),
    });
    inactive.forEach((p) => options.push(toOption(p)));
  }
  return options;
});

async function handleProviderSelect(providerId: string) {
  if (providerId !== defaultProvider.value?.id) {
    await setDefaultProvider(providerId);
  }
}

// The in-progress draft is backed by the store (per active tab) so it survives
// a page reload and switching tabs. setDraft persists (debounced) to
// localStorage; clearDraft removes it once the message is sent.
const inputMessage = computed<string>({
  get: () => getDraft(activeTabId.value),
  set: (val) => setDraft(activeTabId.value, val),
});
const messagesContainer = ref<HTMLElement | null>(null);

// Multi-tab handlers
function handleCreateNewTab() {
  createNewTab();
}

function handleSwitchTab(tabId: string) {
  switchTab(tabId);
}

function handleCloseTab(tabId: string) {
  closeTab(tabId);
}

// File handling functions
function triggerFileInput() {
  fileInputRef.value?.click();
}

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files;
  if (!files) return;

  for (const file of Array.from(files)) {
    addAttachment(file);
  }

  input.value = "";
}

function addAttachment(file: File) {
  if (attachments.value.length >= MAX_ATTACHMENTS) {
    message.warning(`Maximum ${MAX_ATTACHMENTS} attachments allowed`);
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    message.error(`File "${file.name}" is too large. Maximum size is 10MB`);
    return;
  }

  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
  const isDoc =
    ALLOWED_DOC_TYPES.includes(file.type) ||
    file.name.endsWith(".txt") ||
    file.name.endsWith(".doc") ||
    file.name.endsWith(".docx");

  if (!isImage && !isDoc) {
    message.error(`File type not supported. Allowed: txt, doc, docx, jpg, jpeg, png`);
    return;
  }

  const attachment: Attachment = {
    file,
    name: file.name,
    size: file.size,
    type: isImage ? "image" : "document",
  };

  if (isImage) {
    const reader = new FileReader();
    reader.onload = (e) => {
      attachment.preview = e.target?.result as string;
      attachments.value = [...attachments.value]; // Trigger reactivity
    };
    reader.readAsDataURL(file);
  }

  attachments.value.push(attachment);
}

function removeAttachment(index: number) {
  attachments.value.splice(index, 1);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

// Quick suggestions based on context
const suggestions = computed(() => {
  const contextSuggestions: Record<string, string[]> = {
    logs: ["Analyze recent errors", "Find error patterns", "What caused the failures?"],
    metrics: ["Detect anomalies", "Analyze trends", "Identify bottlenecks"],
    traces: ["Find slow requests", "Analyze latency", "Check dependencies"],
    exemplars: [
      "Find high-value exemplars",
      "Correlate metric spikes to traces",
      "Identify slow trace exemplars",
    ],
    correlations: ["Find correlated signals", "Root cause analysis", "Build incident timeline"],
    alerts: ["Analyze alert patterns", "Find root cause", "Reduce alert fatigue"],
    agents: ["Check host health", "Identify resource hogs", "Agent connectivity issues"],
    dashboard: ["Explain this data", "What stands out?", "Any concerns?"],
  };
  return contextSuggestions[currentContext.value] || contextSuggestions.dashboard;
});

// Auto-scroll to bottom when new messages arrive
watch(
  displayMessages,
  async () => {
    await nextTick();
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
  },
  { deep: true },
);

// Re-focus the picker whenever the parent bumps the focus signal
watch(
  () => props.pickerFocusSignal,
  async () => {
    await nextTick();
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
  },
);

async function handleSend() {
  if ((!inputMessage.value.trim() && attachments.value.length === 0) || isStreaming.value)
    return;

  const pendingAttachments = [...attachments.value];
  const attachmentPreviews = pendingAttachments
    .filter((a) => a.type === "image" && a.preview)
    .map((a) => ({ name: a.name, mediaType: a.file.type, preview: a.preview! }));
  let messageContent = inputMessage.value;
  // Clear the persisted draft for this tab now that it is being sent.
  clearDraft(activeTabId.value);
  attachments.value = [];

  const fileAttachments: SendMessageAttachment[] = [];

  await Promise.all(
    pendingAttachments.map(
      (a) =>
        new Promise<void>((resolve) => {
          const reader = new FileReader();
          if (a.type === "image") {
            reader.onload = (e) => {
              const dataUrl = e.target?.result as string;
              const commaIdx = dataUrl.indexOf(",");
              const data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
              fileAttachments.push({ mediaType: a.file.type, data, name: a.name });
              resolve();
            };
            reader.onerror = () => resolve();
            reader.readAsDataURL(a.file);
          } else {
            const MAX_TEXT_CHARS = 6000;
            reader.onload = (e) => {
              const text = e.target?.result as string;
              const truncated =
                text.length > MAX_TEXT_CHARS
                  ? text.slice(0, MAX_TEXT_CHARS) +
                    `\n... [truncated, ${text.length - MAX_TEXT_CHARS} chars omitted]`
                  : text;
              messageContent += `\n\n[File: ${a.name}]\n${truncated}`;
              resolve();
            };
            reader.onerror = () => {
              messageContent += `\n\n[Attached: ${a.name}]`;
              resolve();
            };
            reader.readAsText(a.file);
          }
        }),
    ),
  );

  sendMessageStream(
    messageContent,
    fileAttachments.length ? fileAttachments : undefined,
    () => {
      nextTick(() => {
        if (messagesContainer.value) {
          messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
        }
      });
    },
    attachmentPreviews.length ? attachmentPreviews : undefined,
  );
}

function sendQuickMessage(msg: string) {
  inputMessage.value = msg;
  handleSend();
}

function exportConversation() {
  const msgs = displayMessages.value;
  if (!msgs.length) return;

  const provider = defaultProvider.value;
  const modelName = provider?.name ?? "Unknown Model";
  const modelId = provider?.modelId ?? "-";
  const contextLabel = CONTEXT_TYPES[currentContext.value]?.label ?? currentContext.value;
  const exportedAt = new Date().toLocaleString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const title = activeConversation.value?.title ?? "AI Assistant Conversation";

  const lines: string[] = [
    `# ${title}`,
    ``,
    `| Field | Value |`,
    `|-------|-------|`,
    `| **Using Model** | ${modelName} (\`${modelId}\`) |`,
    `| **Context** | ${contextLabel} |`,
    `| **Exported At** | ${exportedAt} |`,
    `| **Messages** | ${msgs.length} |`,
    ``,
    `---`,
    ``,
  ];

  for (const msg of msgs) {
    const role = msg.role === "user" ? "**You**" : `**AI Assistant** _(${modelName})_`;
    const ts = msg.createdAt
      ? new Date(msg.createdAt).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      : "";
    lines.push(`### ${role}${ts ? `  <sub>${ts}</sub>` : ""}`);
    lines.push(``);
    lines.push(msg.content ?? "");
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  }

  return { markdown: lines.join("\n"), title };
}

/** Build the whole-tab conversation markdown, or null if empty. */
function buildConversationExport(): { markdown: string; title: string } | null {
  return exportConversation() ?? null;
}

function conversationBaseName(title: string): string {
  const safe = title.replace(/[^a-zA-Z0-9_-]/g, "_").substring(0, 60);
  return `telemetryflow-ai-${safe}`;
}

function exportConversationMarkdown() {
  const built = buildConversationExport();
  if (!built) return;
  downloadMarkdown(built.markdown, conversationBaseName(built.title));
  message.success("Conversation exported as Markdown");
}

function exportConversationDoc() {
  const built = buildConversationExport();
  if (!built) return;
  downloadWordDoc(built.markdown, conversationBaseName(built.title), built.title);
  message.success("Conversation exported as Word (.doc)");
}

function exportConversationRtf() {
  const built = buildConversationExport();
  if (!built) return;
  downloadRtf(built.markdown, conversationBaseName(built.title));
  message.success("Conversation exported as Rich Text (.rtf)");
}

// Export-format dropdown for the whole-tab conversation.
const exportMenuOptions = [
  { key: "md", label: "Export conversation as Markdown (.md)" },
  { key: "doc", label: "Export conversation as Word (.doc)" },
  { key: "rtf", label: "Export conversation as Rich Text (.rtf)" },
];
function onExportSelect(key: string) {
  if (key === "md") exportConversationMarkdown();
  else if (key === "doc") exportConversationDoc();
  else if (key === "rtf") exportConversationRtf();
}

function goToSettings() {
  router.push("/ai/ai-agent");
}
</script>

<style scoped src="@/platform/styles/components/_tfo-chat-surface.scss"></style>
