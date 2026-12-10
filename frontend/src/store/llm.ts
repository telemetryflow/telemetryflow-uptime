/**
 * LLM Store
 * TASK-11: Pinia store for BYOLLM AI Insights module
 */

import { defineStore } from "pinia";
import { ref, computed, watch } from "vue";
import { llmApi } from "@/api/llm";
import { config } from "@/config";
import { useAppStore } from "@/store/app";
import type {
  LLMProvider,
  Conversation,
  ConversationDetail,
  ChatMessage,
  Insight,
  ContextType,
  CreateLLMProviderRequest,
  UpdateLLMProviderRequest,
  SendMessageRequest,
  SendMessageAttachment,
  GenerateInsightRequest,
  ListLLMProvidersQuery,
  ListConversationsQuery,
  StreamEvent,
} from "@/types/llm";

export const useLLMStore = defineStore("llm", () => {
  // ==================== STATE ====================

  // Providers
  const providers = ref<LLMProvider[]>([]);
  const defaultProvider = ref<LLMProvider | null>(null);
  const selectedProvider = ref<LLMProvider | null>(null);
  const providersLoading = ref(false);
  const providersTotal = ref(0);

  // Conversations
  const conversations = ref<Conversation[]>([]);
  const activeConversation = ref<ConversationDetail | null>(null);
  const conversationsLoading = ref(false);
  const conversationsTotal = ref(0);
  // History-list cache: timestamp of the last successful page-1 load. The
  // ChatHistory panel is v-if-mounted fresh on every open, so without this it
  // refetched the whole list on every open. We only refetch when the cache is
  // stale or has been invalidated (e.g. a new conversation was created).
  const conversationsLoadedAt = ref(0);
  const CONVERSATIONS_STALE_MS = 60_000;

  // Multi-tab chat state
  // BUGFIX: Each tab has a unique conversationUuid for conversation isolation
  // This prevents chat from a previous tab leaking into a new tab
  interface ChatTab {
    id: string;
    conversationUuid: string;
    title: string;
    conversation: ConversationDetail | null;
    contextType: ContextType;
    contextId?: string;
    streamingMessage: string;
    isStreaming: boolean;
    streamingTabId?: string;
  }

  const chatTabs = ref<ChatTab[]>([]);
  const activeTabId = ref<string | null>(null);
  const maxTabs = 8;

  // Chat state
  const chatOpen = ref(false);
  const chatMinimized = ref(false);
  const currentContext = ref<ContextType>("dashboard");
  const currentContextId = ref<string | undefined>(undefined);
  // Multi-context: features the user has tagged so ONE question fans out across
  // several materialized views. Empty → single auto-detected currentContext.
  const selectedContexts = ref<ContextType[]>([]);
  // Bumped by openAskAssistant() to signal ChatBox to enter fullscreen and focus
  // the context tag picker (used by the "Ask TFO-Assistant" nav item).
  const askAssistantTrigger = ref(0);
  const streamingMessage = ref<string>("");
  const isStreaming = ref(false);

  // Insights
  const currentInsight = ref<Insight | null>(null);
  const insightLoading = ref(false);

  // General
  const error = ref<string | null>(null);

  // ==================== GETTERS ====================

  const hasDefaultProvider = computed(() => !!defaultProvider.value);

  const activeProviders = computed(() =>
    providers.value.filter((p) => p.isActive),
  );

  const recentConversations = computed(() => conversations.value.slice(0, 5));

  // Multi-tab getters
  const activeTab = computed(
    () => chatTabs.value.find((t) => t.id === activeTabId.value) || null,
  );

  const canCreateNewTab = computed(() => chatTabs.value.length < maxTabs);

  const currentMessages = computed(
    () => activeConversation.value?.messages || [],
  );

  const displayMessages = computed(() => {
    const messages = [...currentMessages.value];
    if (streamingMessage.value) {
      messages.push({
        id: "streaming",
        role: "assistant",
        content: streamingMessage.value,
        createdAt: new Date().toISOString(),
      });
    }
    return messages;
  });

  // ==================== PROVIDER ACTIONS ====================

  async function loadProviders(query: ListLLMProvidersQuery = {}) {
    providersLoading.value = true;
    error.value = null;
    try {
      const result = await llmApi.listProviders(query);
      providers.value = result?.items ?? [];
      providersTotal.value = result?.total ?? 0;
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to load providers";
      providers.value = [];
      providersTotal.value = 0;
    } finally {
      providersLoading.value = false;
    }
  }

  async function loadDefaultProvider() {
    try {
      defaultProvider.value = await llmApi.getDefaultProvider();
    } catch (e) {
      if (import.meta.env.DEV)
        console.error("Failed to load default provider:", e);
      defaultProvider.value = null;
    }
  }

  async function createProvider(
    data: CreateLLMProviderRequest,
  ): Promise<LLMProvider> {
    providersLoading.value = true;
    error.value = null;
    try {
      const provider = await llmApi.createProvider(data);
      providers.value.unshift(provider);
      if (data.isDefault) {
        defaultProvider.value = provider;
      }
      return provider;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to create provider";
      throw e;
    } finally {
      providersLoading.value = false;
    }
  }

  async function updateProvider(
    id: string,
    data: UpdateLLMProviderRequest,
  ): Promise<LLMProvider> {
    error.value = null;
    try {
      const updated = await llmApi.updateProvider(id, data);
      const index = providers.value.findIndex((p) => p.id === id);
      if (index !== -1) {
        providers.value[index] = updated;
      }
      if (defaultProvider.value?.id === id) {
        defaultProvider.value = updated;
      }
      if (selectedProvider.value?.id === id) {
        selectedProvider.value = updated;
      }
      return updated;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to update provider";
      throw e;
    }
  }

  async function setDefaultProvider(id: string): Promise<void> {
    error.value = null;
    try {
      await llmApi.setDefaultProvider(id);
      await loadProviders({ pageSize: config.limitDataMax });
      defaultProvider.value = providers.value.find((p) => p.isDefault) ?? null;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to set default provider";
      throw e;
    }
  }

  async function validateProvider(
    id: string,
  ): Promise<{ valid: boolean; message: string }> {
    try {
      return await llmApi.validateProvider(id);
    } catch (e) {
      return {
        valid: false,
        message: e instanceof Error ? e.message : "Validation failed",
      };
    }
  }

  async function deleteProvider(id: string): Promise<void> {
    error.value = null;
    try {
      await llmApi.deleteProvider(id);
      providers.value = providers.value.filter((p) => p.id !== id);
      if (defaultProvider.value?.id === id) {
        defaultProvider.value = null;
      }
      if (selectedProvider.value?.id === id) {
        selectedProvider.value = null;
      }
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to delete provider";
      throw e;
    }
  }

  function selectProvider(provider: LLMProvider | null) {
    selectedProvider.value = provider;
  }

  // ==================== CONVERSATION ACTIONS ====================

  async function loadConversations(query: ListConversationsQuery = {}) {
    conversationsLoading.value = true;
    error.value = null;
    try {
      const result = await llmApi.listConversations(query);
      conversations.value = result?.items ?? [];
      conversationsTotal.value = result?.total ?? 0;
      conversationsLoadedAt.value = Date.now();
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to load conversations";
      conversations.value = [];
      conversationsTotal.value = 0;
    } finally {
      conversationsLoading.value = false;
    }
  }

  /**
   * Load the conversation list only when needed. Returns the cached list if it
   * was fetched recently (within CONVERSATIONS_STALE_MS) and is non-empty,
   * unless `force` is set. This is what the ChatHistory panel calls on open so
   * that toggling the panel does not trigger a network refetch every time.
   */
  async function ensureConversationsLoaded(
    query: ListConversationsQuery = {},
    force = false,
  ) {
    const isFresh =
      conversations.value.length > 0 &&
      Date.now() - conversationsLoadedAt.value < CONVERSATIONS_STALE_MS;
    if (!force && isFresh) return;
    await loadConversations(query);
  }

  /** Mark the cached conversation list stale so the next open refetches. */
  function invalidateConversations() {
    conversationsLoadedAt.value = 0;
  }

  async function loadConversation(id: string) {
    conversationsLoading.value = true;
    error.value = null;
    try {
      activeConversation.value = await llmApi.getConversation(id);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to load conversation";
      throw e;
    } finally {
      conversationsLoading.value = false;
    }
  }

  async function archiveConversation(id: string) {
    error.value = null;
    try {
      await llmApi.archiveConversation(id);
      const conv = conversations.value.find((c) => c.id === id);
      if (conv) {
        conv.isArchived = true;
      }
      if (activeConversation.value?.id === id) {
        activeConversation.value.isArchived = true;
      }
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to archive conversation";
      throw e;
    }
  }

  async function deleteConversation(id: string) {
    error.value = null;
    try {
      await llmApi.deleteConversation(id);
      conversations.value = conversations.value.filter((c) => c.id !== id);
      if (activeConversation.value?.id === id) {
        activeConversation.value = null;
      }
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to delete conversation";
      throw e;
    }
  }

  function clearActiveConversation() {
    activeConversation.value = null;
    streamingMessage.value = "";
  }

  /**
   * Load a conversation from history and set it as the active tab's conversation.
   * Called when the user clicks an item in the ChatHistory panel.
   */
  async function openHistoryConversation(id: string) {
    await loadConversation(id); // sets activeConversation.value
    // Sync into the currently active tab so switching tabs doesn't lose it
    if (activeTabId.value) {
      const tab = chatTabs.value.find((t) => t.id === activeTabId.value);
      if (tab && activeConversation.value) {
        tab.conversation = JSON.parse(JSON.stringify(activeConversation.value));
        const title = tab.conversation?.title;
        if (title) {
          tab.title = title.length > 30 ? title.substring(0, 30) + "…" : title;
        }
      }
    }
  }

  // ==================== CHAT ACTIONS ====================

  async function sendMessage(message: string): Promise<void> {
    if (!message.trim()) return;

    error.value = null;
    const appStore = useAppStore();
    const timeRange = appStore.globalTimeRange;
    const request: SendMessageRequest = {
      message,
      conversationId: activeConversation.value?.id,
      contextType: currentContext.value,
      contextId: currentContextId.value,
      timeFrom: new Date(timeRange.start).toISOString(),
      timeTo: new Date(timeRange.end).toISOString(),
    };

    try {
      const response = await llmApi.sendMessage(request);

      // Update or create conversation
      if (activeConversation.value) {
        activeConversation.value.messages.push(
          {
            id: `user-${Date.now()}`,
            role: "user",
            content: message,
            createdAt: new Date().toISOString(),
          },
          response.message,
        );
        activeConversation.value.messageCount += 2;
        activeConversation.value.lastMessageAt = response.message.createdAt;
      } else {
        activeConversation.value = {
          id: response.conversationId,
          title: message.substring(0, 100),
          contextType: currentContext.value,
          contextId: currentContextId.value,
          messageCount: 2,
          totalTokensUsed: response.usage?.totalTokens || 0,
          lastMessageAt: response.message.createdAt,
          isArchived: false,
          createdAt: new Date().toISOString(),
          messages: [
            {
              id: `user-${Date.now()}`,
              role: "user",
              content: message,
              createdAt: new Date().toISOString(),
            },
            response.message,
          ],
        };
        // Add to conversations list
        conversations.value.unshift({
          id: response.conversationId,
          title: message.substring(0, 100),
          contextType: currentContext.value,
          contextId: currentContextId.value,
          messageCount: 2,
          totalTokensUsed: response.usage?.totalTokens || 0,
          lastMessageAt: response.message.createdAt,
          isArchived: false,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to send message";
      throw e;
    }
  }

  function sendMessageStream(
    message: string,
    attachments?: SendMessageAttachment[],
    onComplete?: () => void,
    attachmentPreviews?: Array<{ name: string; mediaType: string; preview: string }>,
  ): () => void {
    if (!message.trim() && !attachments?.length) return () => {};

    error.value = null;
    streamingMessage.value = "";
    isStreaming.value = true;

    // IMPORTANT: Save the tab ID that is currently streaming
    const streamingTabId = activeTabId.value;
    
    // IMPORTANT: Use conversationId from the active tab for isolation
    const currentTab = chatTabs.value.find((t) => t.id === streamingTabId);
    const tabConversationId = currentTab?.conversation?.id;


    // Include global time range so backend queries ClickHouse/PG for the correct interval
    const appStore = useAppStore();
    const timeRange = appStore.globalTimeRange;

    const request: SendMessageRequest = {
      message,
      conversationId: tabConversationId || activeConversation.value?.id,
      contextType: currentContext.value,
      contextTypes: selectedContexts.value.length
        ? [...selectedContexts.value]
        : undefined,
      contextId: currentContextId.value,
      timeFrom: new Date(timeRange.start).toISOString(),
      timeTo: new Date(timeRange.end).toISOString(),
      attachments: attachments?.length ? attachments : undefined,
    };

    // Add user message immediately — must push to BOTH activeConversation and
    // targetTab.conversation so the "end" event replacing activeConversation
    // with a JSON.parse(targetTab.conversation) copy does not drop this message.
    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user" as const,
      content: message,
      createdAt: new Date().toISOString(),
      attachments: attachmentPreviews?.length ? attachmentPreviews : undefined,
    };
    if (activeConversation.value) {
      activeConversation.value.messages.push(userMsg);
    }
    if (currentTab?.conversation) {
      currentTab.conversation.messages.push({ ...userMsg });
    }

    const abort = llmApi.createMessageStream(
      request,
      (event: StreamEvent) => {
        // IMPORTANT: Only update if still on the same tab
        const isStillActiveTab = activeTabId.value === streamingTabId;
        const targetTab = chatTabs.value.find((t) => t.id === streamingTabId);
        
        if (!targetTab) return;

        switch (event.type) {
          case "start":
            if (!targetTab.conversation) {
              // New conversation: initialize with the user message already pushed above
              const newConversation: ConversationDetail = {
                id: event.conversationId,
                title: message.substring(0, 100),
                contextType: currentContext.value,
                contextId: currentContextId.value,
                messageCount: 1,
                totalTokensUsed: 0,
                isArchived: false,
                createdAt: new Date().toISOString(),
                messages: [{ ...userMsg }],
              };

              targetTab.conversation = newConversation;

              // A brand-new conversation now exists on the server — mark the
              // history-list cache stale so the next ChatHistory open refetches
              // and surfaces it.
              invalidateConversations();

              if (isStillActiveTab) {
                activeConversation.value = JSON.parse(JSON.stringify(newConversation));
              }
            }
            // Update tab state when streaming starts
            targetTab.isStreaming = true;
            if (isStillActiveTab) {
              isStreaming.value = true;
            }
            break;

          case "chunk":
            // Update streaming message in target tab
            targetTab.streamingMessage += event.content;
            
            // Update global state only if still on the same tab
            if (isStillActiveTab) {
              streamingMessage.value = targetTab.streamingMessage;
            }
            break;

          case "end":
            // Finalize the message di tab target
            if (targetTab.conversation) {
              targetTab.conversation.messages.push({
                id: event.messageId,
                role: "assistant",
                content: targetTab.streamingMessage,
                latencyMs: event.latencyMs,
                createdAt: new Date().toISOString(),
              });
              targetTab.conversation.messageCount += 1;
              targetTab.conversation.lastMessageAt = new Date().toISOString();
              
              // Auto-update tab title from first user message
              if (targetTab.title.startsWith("Chat ")) {
                const firstUserMsg = targetTab.conversation.messages.find(
                  (m) => m.role === "user",
                );
                if (firstUserMsg) {
                  targetTab.title =
                    firstUserMsg.content.substring(0, 30) +
                    (firstUserMsg.content.length > 30 ? "..." : "");
                }
              }
            }
            
            // Reset streaming state di tab target
            targetTab.streamingMessage = "";
            targetTab.isStreaming = false;
            
            // Update global state only if still on the same tab
            if (isStillActiveTab) {
              activeConversation.value = targetTab.conversation
                ? JSON.parse(JSON.stringify(targetTab.conversation))
                : null;
              streamingMessage.value = "";
              isStreaming.value = false;
            }
            
            onComplete?.();
            break;

          case "error":
            error.value = event.message;
            targetTab.streamingMessage = "";
            targetTab.isStreaming = false;
            
            if (isStillActiveTab) {
              streamingMessage.value = "";
              isStreaming.value = false;
            }
            break;
        }
      },
      (err) => {
        error.value = err.message;
        const targetTab = chatTabs.value.find((t) => t.id === streamingTabId);
        if (targetTab) {
          targetTab.streamingMessage = "";
          targetTab.isStreaming = false;
          // Show the error as a message bubble in the conversation
          if (targetTab.conversation) {
            targetTab.conversation.messages.push({
              id: `error-${Date.now()}`,
              role: "assistant",
              content: err.message,
              isError: true,
              createdAt: new Date().toISOString(),
            });
          }
        }

        if (activeTabId.value === streamingTabId) {
          streamingMessage.value = "";
          isStreaming.value = false;
          if (activeConversation.value && targetTab?.conversation) {
            activeConversation.value = JSON.parse(JSON.stringify(targetTab.conversation));
          }
        }
      },
    );

    return abort;
  }

  // ==================== CHAT UI ACTIONS ====================

  function openChat() {
    chatOpen.value = true;
    chatMinimized.value = false;
  }

  /**
   * Open the assistant as a full "Ask TFO-Assistant" experience: maximized
   * chat with the multi-context tag picker focused. Wired to the AI-domain
   * "Ask TFO-Assistant" nav item.
   */
  function openAskAssistant() {
    openChat();
    askAssistantTrigger.value++;
  }

  function toggleSelectedContext(contextType: ContextType) {
    selectedContexts.value = selectedContexts.value.includes(contextType)
      ? selectedContexts.value.filter((c) => c !== contextType)
      : [...selectedContexts.value, contextType];
  }

  function clearSelectedContexts() {
    selectedContexts.value = [];
  }

  function closeChat() {
    chatOpen.value = false;
    chatMinimized.value = false;
  }

  function minimizeChat() {
    chatMinimized.value = true;
  }

  function maximizeChat() {
    chatMinimized.value = false;
  }

  function toggleChat() {
    if (chatOpen.value && !chatMinimized.value) {
      closeChat();
    } else {
      openChat();
    }
  }

  function setContext(contextType: ContextType, contextId?: string) {
    currentContext.value = contextType;
    currentContextId.value = contextId;
  }

  // ==================== MULTI-TAB ACTIONS ====================

  // Helper functions for UUID generation
  function generateTabId(): string {
    return `tab-${Date.now()}-${crypto.randomUUID()}`;
  }

  function generateConversationUuid(): string {
    return `conv-${Date.now()}-${crypto.randomUUID()}`;
  }

  function startNewConversation() {
    // Reset conversation for the active tab only (isolated)
    activeConversation.value = null;
    streamingMessage.value = "";
    
    // Update the active tab
    if (activeTabId.value) {
      const tab = chatTabs.value.find((t) => t.id === activeTabId.value);
      if (tab) {
        tab.conversation = null;
        tab.streamingMessage = "";
        // Generate new UUID for a new conversation in this tab
        tab.conversationUuid = generateConversationUuid();
        tab.title = `Chat ${chatTabs.value.indexOf(tab) + 1}`;
      }
    }
  }

  function createNewTab(contextType?: ContextType): string | null {
    if (chatTabs.value.length >= maxTabs) {
      console.warn(`Cannot create new tab: maximum ${maxTabs} tabs reached`);
      return null;
    }

    // IMPORTANT: Save the currently active tab state BEFORE creating a new tab
    // Including if streaming is in progress - streaming will continue in the background
    if (activeTabId.value) {
      const currentTab = chatTabs.value.find((t) => t.id === activeTabId.value);
      if (currentTab) {
        // Save the currently running conversation
        // No deep copy needed since streaming event handler updates the tab directly
        currentTab.conversation = activeConversation.value;
        
      }
    }

    const tabId = generateTabId();
    const conversationUuid = generateConversationUuid();
    
    
    const newTab: ChatTab = {
      id: tabId,
      conversationUuid: conversationUuid,
      title: `Chat ${chatTabs.value.length + 1}`,
      conversation: null,
      contextType: contextType || currentContext.value,
      contextId: currentContextId.value,
      streamingMessage: "",
      isStreaming: false,
    };

    chatTabs.value.push(newTab);
    activeTabId.value = tabId;

    // Reset active conversation for the new tab (isolated)
    activeConversation.value = null;
    streamingMessage.value = "";
    isStreaming.value = false;

    return tabId;
  }

  function switchTab(tabId: string) {
    const tab = chatTabs.value.find((t) => t.id === tabId);
    if (!tab) {
      console.error(`Tab not found: ${tabId}`);
      return;
    }


    // Save current tab state before switching (per-tab isolation)
    if (activeTabId.value) {
      const currentTab = chatTabs.value.find((t) => t.id === activeTabId.value);
      if (currentTab) {
        // Save conversation state to the currently active tab with deep copy
        currentTab.conversation = activeConversation.value
          ? JSON.parse(JSON.stringify(activeConversation.value))
          : null;
        currentTab.streamingMessage = streamingMessage.value;
        currentTab.isStreaming = isStreaming.value;
        
      }
    }

    // Switch to new tab - load conversation from the selected tab
    activeTabId.value = tabId;
    
    // IMPORTANT: Load conversation specific to this tab (isolated) with deep copy
    // Never share conversation between tabs
    activeConversation.value = tab.conversation
      ? JSON.parse(JSON.stringify(tab.conversation))
      : null;
    streamingMessage.value = tab.streamingMessage;
    isStreaming.value = tab.isStreaming;
    currentContext.value = tab.contextType;
    currentContextId.value = tab.contextId;
    
  }

  function closeTab(tabId: string) {
    const index = chatTabs.value.findIndex((t) => t.id === tabId);
    if (index === -1) return;

    // Don't close if streaming
    const tab = chatTabs.value[index];
    if (tab.isStreaming) return;

    clearDraft(tabId);
    chatTabs.value.splice(index, 1);

    // If closing active tab, switch to another tab
    if (activeTabId.value === tabId) {
      if (chatTabs.value.length > 0) {
        // Switch to the next tab or the previous one
        const newIndex = Math.min(index, chatTabs.value.length - 1);
        switchTab(chatTabs.value[newIndex].id);
      } else {
        activeTabId.value = null;
        activeConversation.value = null;
        streamingMessage.value = "";
        isStreaming.value = false;
      }
    }
  }

  function renameTab(tabId: string, newTitle: string) {
    const tab = chatTabs.value.find((t) => t.id === tabId);
    if (tab) {
      tab.title = newTitle.trim() || `Chat ${chatTabs.value.indexOf(tab) + 1}`;
    }
  }

  function updateActiveTabConversation() {
    if (activeTabId.value) {
      const tab = chatTabs.value.find((t) => t.id === activeTabId.value);
      if (tab) {
        // Deep copy to ensure isolation between tabs
        tab.conversation = activeConversation.value 
          ? JSON.parse(JSON.stringify(activeConversation.value))
          : null;
        
        // Auto-update title from first message
        if (
          tab.conversation?.messages.length &&
          tab.title.startsWith("Chat ")
        ) {
          const firstUserMsg = tab.conversation.messages.find(
            (m) => m.role === "user",
          );
          if (firstUserMsg) {
            tab.title =
              firstUserMsg.content.substring(0, 30) +
              (firstUserMsg.content.length > 30 ? "..." : "");
          }
        }
      }
    }
  }

  // Mock seed — a sample "uptime insight" exchange so the Ask-Assistant page
  // opens with a real conversation instead of the empty state. Deterministic
  // (fixed ids/timestamps) + reflects the seed-default model (claude-opus-4-8).
  function buildMockUptimeConversation(): ConversationDetail {
    const createdAt = "2026-11-26T08:40:00.000Z";
    const messages: ChatMessage[] = [
      {
        id: "mock-msg-u1",
        role: "user",
        content:
          "What's driving the uptime dip on the TelemetryFlow status page this week?",
        createdAt,
      },
      {
        id: "mock-msg-a1",
        role: "assistant",
        modelId: "claude-opus-4-8",
        tokensUsed: 486,
        latencyMs: 1920,
        createdAt: "2026-11-26T08:40:02.000Z",
        content:
          "## Uptime insight — last 7 days\n\n**Summary:** Composite uptime across public monitors fell to **99.63%** (from 99.98% the prior week), driven almost entirely by two incidents on the **payments API** monitor. SLO (99.9%) is still met, but error budget is 63% consumed.\n\n**Key findings**\n- **TelemetryFlow Payments API** — 2 outages: `2026-11-23 02:14–02:41 UTC` (27 min) and `2026-11-25 14:08–14:19 UTC` (11 min). Both HTTP 503 from the checkout→payments dependency.\n- **MTTR** improved run-over-run: 38 min → **19 min** (on-call ack within 3 min both times).\n- **Official Website** and **Demo** monitors held **100%**; latency p95 steady at 126 ms / 529 ms.\n- Root cause of both payments outages: Postgres connection-pool exhaustion (pool 20/20 for the outage windows).\n\n**Recommendations**\n1. Raise the payments DB pool ceiling and add a circuit breaker on the checkout→payments call.\n2. Add a synthetic check on the pool-utilization metric (alert > 85%).\n3. Backfill a status-page incident post-mortem for the 11-23 event.",
      },
      {
        id: "mock-msg-u2",
        role: "user",
        content:
          "Which deployment correlated with the second payments outage, and was it rolled back?",
        createdAt: "2026-11-26T08:42:00.000Z",
      },
      {
        id: "mock-msg-a2",
        role: "assistant",
        modelId: "claude-opus-4-8",
        tokensUsed: 312,
        latencyMs: 1480,
        createdAt: "2026-11-26T08:42:02.000Z",
        content:
          "**Correlated deploy:** `payments v2.6.1` rolled out at **14:05 UTC** on 11-25 — 3 minutes before the outage began (14:08). It added a synchronous fraud-check query per request that held a DB connection for the full call.\n\n**Rollback:** Yes — auto-rollback fired at **14:17 UTC** (SLO burn-rate alert) and restored `payments v2.6.0`; the monitor recovered at 14:19, no manual intervention.\n\n**Follow-up:** the permanent fix (async fraud-check) is tracked in `PAY-2291`, staged for the next release. I'd keep the pool-utilisation synthetic check from recommendation #2 as a leading indicator even after the fix ships.",
      },
    ];
    return {
      id: "mock-convo-uptime-insight",
      title: "Uptime insight — status page",
      contextType: "dashboard",
      messageCount: messages.length,
      totalTokensUsed: 798,
      lastMessageAt: messages[messages.length - 1].createdAt,
      isArchived: false,
      createdAt,
      messages,
    };
  }

  function buildMockCostConversation(): ConversationDetail {
    const createdAt = "2026-11-26T09:15:00.000Z";
    const messages: ChatMessage[] = [
      {
        id: "mock-msg-c1",
        role: "user",
        content:
          "Which services drove the infrastructure cost increase this month, and where can we cut?",
        createdAt,
      },
      {
        id: "mock-msg-c2",
        role: "assistant",
        modelId: "claude-opus-4-8",
        tokensUsed: 512,
        latencyMs: 2040,
        createdAt: "2026-11-26T09:15:03.000Z",
        content:
          "## Cost insight — November\n\n**Summary:** Total cloud spend rose **+18%** MoM to **$42,180**. ~74% of the increase is ClickHouse storage + the Confluent Kafka tier; BYOLLM spend is flat.\n\n**Top movers**\n- **ClickHouse storage** +$3,210 — log retention was raised 30→45 days on 11-08.\n- **Confluent Kafka** +$1,940 — checkout throughput +2.1× after the seasonal ramp.\n- **ClickHouse compute** +$640 — label cardinality on `http_server_duration`.\n- BYOLLM (Anthropic/OpenAI/Gemini): **$6,120**, flat; Opus 4.8 is 61% of tokens.\n\n**Recommendations**\n1. Drop debug-log retention to 14 days (~**$1,800/mo**); keep 45d only for audit logs.\n2. Add a cardinality budget on `http_server_duration` (drop 3 high-churn labels).\n3. Right-size the Kafka tier once the seasonal ramp ends (~$900/mo).",
      },
    ];
    return {
      id: "mock-convo-cost-insight",
      title: "Cost insight — November",
      contextType: "dashboard",
      messageCount: messages.length,
      totalTokensUsed: 512,
      lastMessageAt: messages[messages.length - 1].createdAt,
      isArchived: false,
      createdAt,
      messages,
    };
  }

  function buildMockLatencyConversation(): ConversationDetail {
    const createdAt = "2026-11-26T10:05:00.000Z";
    const messages: ChatMessage[] = [
      {
        id: "mock-msg-l1",
        role: "user",
        content:
          "Root cause of the checkout p99 latency spike around 14:00 UTC today?",
        createdAt,
      },
      {
        id: "mock-msg-l2",
        role: "assistant",
        modelId: "claude-opus-4-8",
        tokensUsed: 438,
        latencyMs: 1760,
        createdAt: "2026-11-26T10:05:02.000Z",
        content:
          "## Latency RCA — checkout\n\n**Summary:** `checkout` p99 jumped **182 ms → 1.41 s** between **13:58–14:12 UTC**, then recovered. Error rate stayed < 0.4% (no user-facing failures), but conversion dipped ~6% in the window.\n\n**Evidence**\n- Trace waterfall: **92%** of the added latency is in the `payments → postgres` span.\n- Postgres `pg_stat_activity`: pool at **20/20** for 11 of the 14 minutes (connection-pool exhaustion).\n- Correlated deploy: `payments v2.6.1` rolled out 13:55 UTC — added a synchronous fraud-check query per request.\n\n**Recommendations**\n1. Make the fraud-check query async / cached (same per-session result).\n2. Raise the payments DB pool 20→40 and add a 2 s statement timeout.\n3. Add a p99 SLO-burn alert on `checkout` (> 500 ms for 5 min).",
      },
    ];
    return {
      id: "mock-convo-latency-rca",
      title: "Latency RCA — checkout",
      contextType: "dashboard",
      messageCount: messages.length,
      totalTokensUsed: 438,
      lastMessageAt: messages[messages.length - 1].createdAt,
      isArchived: false,
      createdAt,
      messages,
    };
  }

  function initializeTabs() {
    if (chatTabs.value.length !== 0) return;
    if (!config.useMock) {
      createNewTab();
      return;
    }
    // Seed several sample insight conversations as open tabs (+ history) so the
    // Assistant opens with a realistic multi-chat demo, not a single empty tab.
    const convos = [
      buildMockUptimeConversation(),
      buildMockLatencyConversation(),
      buildMockCostConversation(),
    ];
    const seeded: { tabId: string; convo: ConversationDetail }[] = [];
    for (const convo of convos) {
      const tabId = createNewTab();
      if (!tabId) break;
      const tab = chatTabs.value.find((t) => t.id === tabId);
      if (tab) {
        tab.conversation = convo;
        tab.title = convo.title ?? "Insight";
      }
      seeded.push({ tabId, convo });
    }
    // Keep the first (uptime) tab active.
    if (seeded.length > 0) {
      activeTabId.value = seeded[0].tabId;
      activeConversation.value = seeded[0].convo;
    }
    conversations.value = [
      ...convos.map((c) => ({
        id: c.id,
        title: c.title,
        contextType: c.contextType,
        contextId: c.contextId,
        messageCount: c.messageCount,
        totalTokensUsed: c.totalTokensUsed,
        lastMessageAt: c.lastMessageAt,
        isArchived: false,
        createdAt: c.createdAt,
      })),
      ...conversations.value,
    ];
  }

  // ==================== INSIGHT ACTIONS ====================

  async function generateInsight(
    request: GenerateInsightRequest,
  ): Promise<Insight> {
    insightLoading.value = true;
    error.value = null;
    try {
      currentInsight.value = await llmApi.generateInsight(request);
      return currentInsight.value;
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to generate insight";
      throw e;
    } finally {
      insightLoading.value = false;
    }
  }

  async function generateChronology(
    contextType: ContextType,
    contextId?: string,
  ) {
    return generateInsight({
      insightType: "chronology",
      contextType,
      contextId,
    });
  }

  async function generateRootCause(
    contextType: ContextType,
    contextId?: string,
  ) {
    return generateInsight({
      insightType: "root-cause",
      contextType,
      contextId,
    });
  }

  async function generatePrediction(
    contextType: ContextType,
    contextId?: string,
  ) {
    return generateInsight({
      insightType: "prediction",
      contextType,
      contextId,
    });
  }

  async function generateRecommendations(
    contextType: ContextType,
    contextId?: string,
  ) {
    return generateInsight({
      insightType: "recommendation",
      contextType,
      contextId,
    });
  }

  async function detectPatterns(contextType: ContextType, contextId?: string) {
    return generateInsight({
      insightType: "pattern",
      contextType,
      contextId,
    });
  }

  function clearInsight() {
    currentInsight.value = null;
  }

  // ==================== PERSISTENCE (localStorage) ====================
  // Chat state survives a full page reload (NOT just soft navigation). We store
  // a bounded snapshot of the open tabs (+ their conversation & recent
  // messages), the active tab, the selected context tags, and per-tab drafts.
  // Provider API keys / secrets are NEVER persisted here. The global
  // auto-refresh (appStore.refreshInterval) does not touch any of this state —
  // the chat is not telemetry data and no chat code watches the refresh tick —
  // so a refresh tick can never reset the conversation.
  const LLM_STORAGE_KEY = "tfo:llm:chat-state";
  const LLM_DRAFTS_KEY = "tfo:llm:drafts";
  const MAX_PERSISTED_MESSAGES = 50; // per tab, keep the most recent
  let persistTimer: ReturnType<typeof setTimeout> | null = null;

  // Per-tab in-progress draft text. The tag selection is persisted separately
  // via `selectedContexts` in the chat snapshot.
  const drafts = ref<Record<string, string>>({});

  function stripHeavyMessage(m: Record<string, unknown>) {
    // Drop base64 attachment previews — they are large and blow the quota.
    const clone = { ...m };
    delete clone.attachments;
    return clone;
  }

  function buildChatSnapshot() {
    const tabs = chatTabs.value.slice(-maxTabs).map((t) => ({
      id: t.id,
      conversationUuid: t.conversationUuid,
      title: t.title,
      contextType: t.contextType,
      contextId: t.contextId,
      conversation: t.conversation
        ? {
            ...t.conversation,
            messages: (t.conversation.messages ?? [])
              .slice(-MAX_PERSISTED_MESSAGES)
              .map((m) =>
                stripHeavyMessage(m as unknown as Record<string, unknown>),
              ),
          }
        : null,
    }));
    return {
      tabs,
      activeTabId: activeTabId.value,
      selectedContexts: selectedContexts.value,
    };
  }

  function persistChatState() {
    const snapshot = buildChatSnapshot();
    try {
      localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Quota exceeded / serialization failure → degrade: keep tabs + tags but
      // drop message bodies so at least the session shape survives.
      try {
        const light = {
          ...snapshot,
          tabs: snapshot.tabs.map((t) => ({ ...t, conversation: null })),
        };
        localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(light));
      } catch {
        // best-effort — persistence is non-critical
      }
    }
  }

  function schedulePersist() {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(persistChatState, 400);
  }

  function persistDrafts() {
    try {
      localStorage.setItem(LLM_DRAFTS_KEY, JSON.stringify(drafts.value));
    } catch {
      // best-effort
    }
  }

  function hydrateChatState() {
    try {
      const raw = localStorage.getItem(LLM_STORAGE_KEY);
      if (raw) {
        const snapshot = JSON.parse(raw) as {
          tabs?: Array<Record<string, unknown>>;
          activeTabId?: string | null;
          selectedContexts?: ContextType[];
        };
        if (Array.isArray(snapshot.tabs) && snapshot.tabs.length > 0) {
          chatTabs.value = snapshot.tabs.map((t) => ({
            id: String(t.id),
            conversationUuid: String(t.conversationUuid),
            title: String(t.title ?? "Chat"),
            conversation: (t.conversation as ConversationDetail | null) ?? null,
            contextType: (t.contextType as ContextType) ?? "dashboard",
            contextId: t.contextId as string | undefined,
            streamingMessage: "",
            isStreaming: false,
          }));
          const savedActive = snapshot.activeTabId ?? null;
          activeTabId.value =
            savedActive && chatTabs.value.some((t) => t.id === savedActive)
              ? savedActive
              : chatTabs.value[0].id;
          const active = chatTabs.value.find((t) => t.id === activeTabId.value);
          if (active) {
            activeConversation.value = active.conversation
              ? JSON.parse(JSON.stringify(active.conversation))
              : null;
            currentContext.value = active.contextType;
            currentContextId.value = active.contextId;
          }
        }
        if (Array.isArray(snapshot.selectedContexts)) {
          selectedContexts.value = snapshot.selectedContexts;
        }
      }
      const rawDrafts = localStorage.getItem(LLM_DRAFTS_KEY);
      if (rawDrafts) {
        const parsed = JSON.parse(rawDrafts);
        if (parsed && typeof parsed === "object") {
          drafts.value = parsed as Record<string, string>;
        }
      }
    } catch {
      // Corrupt storage — ignore and start fresh.
    }
  }

  // ── Draft helpers (per tab) ──────────────────────────────────────────────
  function getDraft(tabId: string | null): string {
    if (!tabId) return "";
    return drafts.value[tabId] ?? "";
  }

  function setDraft(tabId: string | null, text: string) {
    if (!tabId) return;
    drafts.value = { ...drafts.value, [tabId]: text };
    persistDrafts();
  }

  function clearDraft(tabId: string | null) {
    if (!tabId || !(tabId in drafts.value)) return;
    const next = { ...drafts.value };
    delete next[tabId];
    drafts.value = next;
    persistDrafts();
  }

  // Rehydrate synchronously the first time the store is instantiated, BEFORE
  // any component's onMounted runs initializeTabs() (which only creates a tab
  // when none exist — so restored tabs are preserved).
  hydrateChatState();

  // Persist (debounced) whenever the durable chat shape changes.
  watch([chatTabs, activeTabId, selectedContexts], schedulePersist, {
    deep: true,
  });

  // ==================== INITIALIZATION ====================

  async function initialize() {
    await loadDefaultProvider();
    try {
      await loadConversations({ pageSize: 10, isArchived: false });
    } catch {
      // Silently handle — conversations may not be available yet
    }
  }

  // ==================== RETURN ====================

  return {
    // State
    providers,
    defaultProvider,
    selectedProvider,
    providersLoading,
    providersTotal,
    conversations,
    activeConversation,
    conversationsLoading,
    conversationsTotal,
    chatOpen,
    chatMinimized,
    currentContext,
    currentContextId,
    selectedContexts,
    askAssistantTrigger,
    streamingMessage,
    isStreaming,
    currentInsight,
    insightLoading,
    error,

    // Getters
    hasDefaultProvider,
    activeProviders,
    recentConversations,
    currentMessages,
    displayMessages,
    activeTab,
    canCreateNewTab,

    // Provider actions
    loadProviders,
    loadDefaultProvider,
    createProvider,
    updateProvider,
    setDefaultProvider,
    validateProvider,
    deleteProvider,
    selectProvider,

    // Conversation actions
    loadConversations,
    ensureConversationsLoaded,
    invalidateConversations,
    loadConversation,
    openHistoryConversation,
    archiveConversation,
    deleteConversation,
    clearActiveConversation,

    // Chat actions
    sendMessage,
    sendMessageStream,
    openChat,
    openAskAssistant,
    closeChat,
    minimizeChat,
    maximizeChat,
    toggleChat,
    setContext,
    toggleSelectedContext,
    clearSelectedContexts,
    startNewConversation,

    // Multi-tab actions
    chatTabs,
    activeTabId,
    maxTabs,
    createNewTab,
    switchTab,
    closeTab,
    renameTab,
    updateActiveTabConversation,
    initializeTabs,

    // Draft persistence
    drafts,
    getDraft,
    setDraft,
    clearDraft,

    // Insight actions
    generateInsight,
    generateChronology,
    generateRootCause,
    generatePrediction,
    generateRecommendations,
    detectPatterns,
    clearInsight,

    // Initialization
    initialize,
  };
});
