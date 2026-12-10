<template>
  <div
    class="chat-message-row"
    :style="{
      display: 'flex',
      gap: '12px',
      flexDirection: message.role === 'user' ? 'row-reverse' : 'row',
    }"
  >
    <!-- Avatar -->
    <div
      :style="{
        flexShrink: 0,
        width: '32px',
        height: '32px',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: message.isError ? '#ef4444' : message.role === 'user' ? '#3b82f6' : 'linear-gradient(135deg,#6366f1,#7c3aed)',
        color: '#fff',
      }"
    >
      <TfoIcon
        :icon="message.isError ? 'ion:alert-circle-outline' : message.role === 'user' ? 'ion:person-outline' : 'ion:sparkles-outline'"
        :size="16"
        color="white"
      />
    </div>

    <!-- Message Content -->
    <div
      :style="{
        flex: 1,
        maxWidth: message.role === 'user' ? '85%' : '95%',
        textAlign: message.role === 'user' ? 'right' : 'left',
      }"
    >
      <div
        :style="{
          display: 'inline-block',
          padding: '8px 16px',
          borderRadius: '16px',
          background: message.isError
            ? 'rgba(239,68,68,0.08)'
            : message.role === 'user'
              ? '#3b82f6'
              : 'var(--bg-secondary)',
          color: message.isError
            ? '#ef4444'
            : message.role === 'user'
              ? '#fff'
              : 'var(--text-primary)',
          border: message.isError ? '1px solid rgba(239,68,68,0.3)' : 'none',
          textAlign: 'left',
          minWidth: message.role === 'assistant' ? '200px' : undefined,
        }"
      >
        <!-- Error message -->
        <template v-if="message.isError">
          <p style="white-space:pre-wrap;font-size:0.875rem;font-weight:500;margin:0">
            {{ message.content }}
          </p>
        </template>

        <!-- User message: optional image thumbnails + text -->
        <template v-else-if="message.role === 'user'">
          <div
            v-if="message.attachments?.length"
            style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px"
          >
            <img
              v-for="att in message.attachments"
              :key="att.name"
              :src="att.preview"
              :alt="att.name"
              :title="att.name"
              style="width:80px;height:80px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,0.3)"
            />
          </div>
          <p style="white-space:pre-wrap;font-size:0.875rem;margin:0">
            {{ message.content }}
          </p>
        </template>

        <!-- Assistant message: markdown rendered -->
        <template v-else>
          <div
            class="chat-markdown"
            v-html="renderedContent"
          />
        </template>
      </div>

      <!-- Message metadata + action buttons (assistant only) -->
      <div
        v-if="message.role === 'assistant'"
        style="display:flex;align-items:center;gap:8px;margin-top:4px;min-height:20px"
      >
        <div
          v-if="message.tokensUsed || message.latencyMs"
          style="font-size:0.7rem;color:var(--text-muted);flex-shrink:0"
        >
          <span v-if="message.tokensUsed">{{ message.tokensUsed }} tokens</span>
          <span v-if="message.tokensUsed && message.latencyMs"> &middot; </span>
          <span v-if="message.latencyMs">{{ formatLatency(message.latencyMs) }}</span>
        </div>
        <div
          v-if="!message.isError"
          class="message-actions"
          style="display:flex;align-items:center;gap:4px;opacity:0;transition:opacity 0.15s ease"
        >
          <button
            :style="{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              padding: '2px 7px',
              border: copied ? '1px solid #22c55e' : '1px solid rgba(128,128,128,0.25)',
              borderRadius: '4px',
              background: copied ? 'rgba(34,197,94,0.06)' : 'transparent',
              color: copied ? '#22c55e' : 'var(--text-muted)',
              fontSize: '0.68rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }"
            :title="copied ? 'Copied!' : 'Copy'"
            @click="copyMessage"
          >
            <Icon
              :icon="copied ? 'carbon:checkmark' : 'carbon:copy'"
              width="13"
              height="13"
            />
            <span>{{ copied ? 'Copied' : 'Copy' }}</span>
          </button>
          <button
            style="display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border:1px solid rgba(128,128,128,0.25);border-radius:4px;background:transparent;color:var(--text-muted);font-size:0.68rem;cursor:pointer;white-space:nowrap"
            title="Export this reply as Markdown"
            @click="exportToMarkdown"
          >
            <TfoIcon icon="mdi:language-markdown-outline" :size="13" />
            <span>MD</span>
          </button>
          <button
            style="display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border:1px solid rgba(128,128,128,0.25);border-radius:4px;background:transparent;color:var(--text-muted);font-size:0.68rem;cursor:pointer;white-space:nowrap"
            title="Export this reply as Word (.doc)"
            @click="exportToWord"
          >
            <Icon
              icon="carbon:document-word-processor"
              width="13"
              height="13"
            />
            <span>Doc</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Icon } from "@iconify/vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { formatDateTime } from "@/utils/format";
import { storeToRefs } from "pinia";
import { useLLMStore } from "@/store";
import type { ChatMessage } from "@/types/llm";

const llmStore = useLLMStore();
const { currentContext } = storeToRefs(llmStore);

const props = defineProps<{
  message: ChatMessage;
}>();

// Configure marked for safe rendering
marked.setOptions({
  breaks: true,
  gfm: true,
});

// AI output is attacker-influenceable: restrict link/resource URLs to safe
// schemes so sanitized markdown can never emit javascript:/data: URIs.
const SAFE_URI_SANITIZE = {
  ALLOWED_URI_REGEXP: /^(?:https?|mailto|tel):/i,
};

const renderedContent = computed(() => {
  if (props.message.role === "user") {
    return props.message.content;
  }
  // Render markdown and sanitize
  const html = marked(props.message.content) as string;
  return DOMPurify.sanitize(html, SAFE_URI_SANITIZE);
});

function formatLatency(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}

// ── Action buttons ────────────────────────────────────────────────────────────

const copied = ref(false);

async function copyMessage() {
  try {
    await navigator.clipboard.writeText(props.message.content);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  } catch {
    // fallback for older browsers
    const ta = document.createElement("textarea");
    ta.value = props.message.content;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  }
}

function exportToWord() {
  const html = marked(props.message.content) as string;
  const safe = DOMPurify.sanitize(html, SAFE_URI_SANITIZE);

  const timestamp = formatDateTime(new Date());
  const wordHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8">
  <title>AI Assistant Response</title>
  <!--[if gte mso 9]>
  <xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml>
  <![endif]-->
  <style>
    body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; margin: 2cm; }
    h1, h2, h3 { color: #1e293b; }
    h1 { font-size: 18pt; }
    h2 { font-size: 15pt; }
    h3 { font-size: 13pt; }
    table { border-collapse: collapse; width: 100%; margin: 8pt 0; }
    th, td { border: 1px solid #cbd5e1; padding: 5pt 8pt; text-align: left; }
    th { background-color: #f1f5f9; font-weight: bold; }
    pre, code { font-family: Consolas, Courier New, monospace; font-size: 10pt; background: #f8fafc; padding: 2pt 4pt; }
    pre { padding: 8pt; display: block; }
    blockquote { border-left: 3px solid #6366f1; margin-left: 16pt; padding-left: 8pt; color: #475569; }
    .meta { color: #94a3b8; font-size: 9pt; margin-bottom: 12pt; border-bottom: 1px solid #e2e8f0; padding-bottom: 6pt; }
  
</style>
</head>
<body>
  <div class="meta">AI Assistant Response &mdash; ${timestamp}</div>
  ${safe}
</body>
</html>`.trim();

  const blob = new Blob([wordHtml], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const dt = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  a.download = `telemetryflow-${currentContext.value}-${dt}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportToMarkdown() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const dt = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const blob = new Blob([props.message.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `telemetryflow-${currentContext.value}-${dt}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<style scoped src="@/platform/styles/components/_tfo-chat-markdown.scss"></style>
