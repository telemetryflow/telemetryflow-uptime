<template>
  <div style="width:220px;flex-shrink:0;display:flex;flex-direction:column;border-right:1px solid var(--border-subtle);background:var(--bg-secondary);overflow:hidden">
    <!-- Header -->
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid var(--border-subtle);flex-shrink:0">
      <div style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--text-primary)">
        <TfoIcon
          icon="ion:time-outline"
          :size="14"
          color="#6366f1"
        />
        <span>History</span>
      </div>
      <TfoButton
        variant="ghost"
        size="sm"
        @click="$emit('close')"
      >
        <TfoIcon
          icon="ion:close-outline"
          :size="14"
        />
      </TfoButton>
    </div>

    <!-- Search -->
    <div style="padding:8px 10px 4px;flex-shrink:0">
      <n-input
        v-model:value="searchQuery"
        placeholder="Search..."
        size="small"
        clearable
      >
        <template #prefix>
          <TfoIcon
            icon="ion:search-outline"
            :size="13"
            color="#9ca3af"
          />
        </template>
      </n-input>
    </div>

    <!-- New Conversation -->
    <div style="padding:4px 10px 8px;flex-shrink:0;border-bottom:1px solid var(--border-subtle)">
      <TfoButton
        variant="secondary"
        size="sm"
        style="width:100%"
        @click="handleNewConversation"
      >
        <TfoIcon
          icon="ion:add-outline"
          :size="16"
          style="margin-right:4px"
        />
        New Chat
      </TfoButton>
    </div>

    <!-- List -->
    <div style="flex:1;overflow-y:auto;overflow-x:hidden;padding:6px 0">
      <div
        v-if="conversationsLoading && conversations.length === 0"
        style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px 12px;color:var(--text-muted);font-size:12px;text-align:center"
      >
        <div class="tfo-loader" />
        <span>Loading...</span>
      </div>

      <div
        v-else-if="filteredConversations.length === 0"
        style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px 12px;color:var(--text-muted);font-size:12px;text-align:center"
      >
        <TfoIcon
          icon="ion:chatbox-outline"
          :size="32"
          color="#d1d5db"
        />
        <p style="margin:0">{{ searchQuery ? 'No results' : 'No history yet' }}</p>
      </div>

      <div
        v-else
        style="display:flex;flex-direction:column"
      >
        <div
          v-for="conv in filteredConversations"
          :key="conv.id"
          style="position:relative;display:flex;flex-direction:column;gap:4px;padding:8px 10px;cursor:pointer;transition:background 0.15s;border-left:2px solid transparent"
          :style="{
            background: activeConversation?.id === conv.id ? 'rgba(99,102,241,0.1)' : undefined,
            borderLeftColor: activeConversation?.id === conv.id ? '#6366f1' : 'transparent',
          }"
          @click="handleOpen(conv)"
          @mouseenter="($event.currentTarget as HTMLElement).style.background = 'rgba(99,102,241,0.06)'"
          @mouseleave="($event.currentTarget as HTMLElement).style.background = activeConversation?.id === conv.id ? 'rgba(99,102,241,0.1)' : ''"
        >
          <!-- Context badge -->
          <TfoBadge
            style="font-size:10px;width:fit-content"
            :style="{ background: contextColor(conv.contextType) + '22', color: contextColor(conv.contextType) }"
          >
            {{ contextLabel(conv.contextType) }}
          </TfoBadge>

          <!-- Title + meta -->
          <div style="display:flex;flex-direction:column;gap:2px;padding-right:18px">
            <p
              style="font-size:12px;font-weight:500;color:var(--text-primary);margin:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.3"
              :title="conv.title || 'Untitled'"
            >
              {{ conv.title || 'Untitled' }}
            </p>
            <p style="font-size:10px;color:var(--text-muted);margin:0;display:flex;align-items:center;gap:4px">
              <span>{{ conv.messageCount }} msg{{ conv.messageCount !== 1 ? 's' : '' }}</span>
              <span>&middot;</span>
              <span>{{ relativeTime(conv.lastMessageAt || conv.createdAt) }}</span>
            </p>
          </div>

          <!-- Delete button -->
          <button
            style="position:absolute;top:6px;right:6px;opacity:0;transition:opacity 0.15s;background:transparent;border:none;cursor:pointer;color:#ef4444;padding:2px;border-radius:4px;display:flex;align-items:center"
            title="Delete"
            @click.stop="handleDelete(conv.id)"
            @mouseenter="($event.currentTarget as HTMLElement).style.opacity = '1'"
            @mouseleave="($event.currentTarget as HTMLElement).style.opacity = '0'"
          >
            <TfoIcon
              icon="ion:trash-outline"
              :size="12"
            />
          </button>
        </div>

        <!-- Load more -->
        <div
          v-if="hasMore"
          style="display:flex;justify-content:center;padding:8px"
        >
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="conversationsLoading"
            @click="loadMore"
          >
            Load more
          </TfoButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { NInput, useDialog, useMessage } from 'naive-ui';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { useLLMStore } from '@/store';
import { CONTEXT_TYPES } from '@/types/llm';
import type { Conversation } from '@/types/llm';

const emit = defineEmits<{
  close: [];
}>();

const llmStore = useLLMStore();
const dialog = useDialog();
const message = useMessage();

const {
  conversations,
  conversationsLoading,
  conversationsTotal,
  activeConversation,
} = storeToRefs(llmStore);

const {
  loadConversations,
  ensureConversationsLoaded,
  openHistoryConversation,
  deleteConversation,
  startNewConversation,
} = llmStore;

// ── State ──────────────────────────────────────────────────────────────────────
const searchQuery = ref('');
const pageSize = 30;
const currentPage = ref(1);

// ── Computed ───────────────────────────────────────────────────────────────────
const filteredConversations = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  if (!q) return conversations.value;
  return conversations.value.filter((c) =>
    (c.title || '').toLowerCase().includes(q),
  );
});

const hasMore = computed(
  () => conversations.value.length < conversationsTotal.value && !searchQuery.value,
);

// ── Actions ────────────────────────────────────────────────────────────────────
async function load(reset = false) {
  if (reset) {
    // Initial / re-open load: use the cached loader so toggling the history
    // panel does not refetch the whole list on every open. It only hits the
    // network when the cache is stale or was invalidated by a new conversation.
    currentPage.value = 1;
    await ensureConversationsLoaded({
      pageSize,
      page: 1,
      isArchived: false,
    });
    return;
  }
  await loadConversations({
    pageSize,
    page: currentPage.value,
    isArchived: false,
  });
}

async function loadMore() {
  currentPage.value++;
  await loadConversations({
    pageSize,
    page: currentPage.value,
    isArchived: false,
  });
}

async function handleOpen(conv: Conversation) {
  try {
    await openHistoryConversation(conv.id);
    emit('close');
  } catch {
    message.error('Failed to load conversation');
  }
}

function handleNewConversation() {
  startNewConversation();
  emit('close');
}

function handleDelete(id: string) {
  dialog.warning({
    title: 'Delete Conversation',
    content: 'Are you sure you want to delete this conversation? This cannot be undone.',
    positiveText: 'Delete',
    negativeText: 'Cancel',
    onPositiveClick: async () => {
      try {
        await deleteConversation(id);
        message.success('Conversation deleted');
      } catch {
        message.error('Failed to delete conversation');
      }
    },
  });
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function contextLabel(ct: string): string {
  return CONTEXT_TYPES[ct as keyof typeof CONTEXT_TYPES]?.label?.split(' ')[0] || ct;
}

const CONTEXT_COLORS: Record<string, string> = {
  metrics: '#3b82f6',
  logs: '#10b981',
  traces: '#8b5cf6',
  alerts: '#ef4444',
  dashboard: '#6366f1',
  kubernetes: '#0ea5e9',
  infrastructure: '#f59e0b',
  uptime: '#22c55e',
  'service-map': '#06b6d4',
  'network-map': '#14b8a6',
  reports: '#a855f7',
};

function contextColor(ct: string): string {
  return CONTEXT_COLORS[ct] || '#6366f1';
}

function relativeTime(iso?: string): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Lifecycle ──────────────────────────────────────────────────────────────────
onMounted(() => load(true));

// Reload when search cleared
watch(searchQuery, (val) => {
  if (!val) load(true);
});
</script>
