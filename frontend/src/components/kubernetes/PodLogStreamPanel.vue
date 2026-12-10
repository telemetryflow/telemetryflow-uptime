<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount, nextTick } from "vue";
import { Icon } from "@iconify/vue";
import {
  NCheckbox,
  NInput,
  NSelect,
} from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { kubernetesApi } from "@/api/kubernetes";
import type { PodLogLine } from "@/api/kubernetes";
import { levelColors } from "@/utils";

const props = defineProps<{
  clusterId: string;
  namespace?: string;
  podName?: string;
  containers?: string[];
  /** When true, fetches node-level logs (filter by node name) */
  nodeMode?: boolean;
  /** When true, fetches namespace-level logs (all pods in namespace) */
  namespaceMode?: boolean;
}>();

// ─── Parsed log line ─────────────────────────────────────────────────────────
interface ParsedLog {
  time: string;
  level: string;
  source: string;
  body: string;
}

const logLines = ref<ParsedLog[]>([]);
const loading = ref(false);
const streaming = ref(false);
const error = ref("");
const searchQuery = ref("");
const autoScroll = ref(true);
const selectedContainer = ref("");
const tailLines = ref(500);
/** Indicates logs came from agent (live) vs ClickHouse (historical) */
const logSource = ref<"agent" | "clickhouse" | "">("");

const terminalRef = ref<HTMLElement | null>(null);
let eventSource: EventSource | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
/** Track the latest timestamp we've seen so polling only fetches newer lines */
let lastSeenTimestamp = "";

const POLL_INTERVAL_MS = 3000;
const MAX_DISPLAY_LINES = 500;

const tailOptions = [
  { label: "100 logs", value: 100 },
  { label: "500 logs", value: 500 },
  { label: "1000 logs", value: 1000 },
  { label: "5000 logs", value: 5000 },
];

const containerOptions = computed(() => {
  const containers = props.containers ?? [];
  if (containers.length === 0) return [{ label: "Default", value: "" }];
  return containers.map((c) => ({ label: c, value: c }));
});

const displayedLines = computed(() => {
  let lines = logLines.value;
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    lines = lines.filter(
      (l) =>
        l.body.toLowerCase().includes(q) ||
        l.source.toLowerCase().includes(q) ||
        l.level.toLowerCase().includes(q),
    );
  }
  return lines.slice(0, MAX_DISPLAY_LINES);
});

const statsInfo = computed(() => ({
  total: displayedLines.value.length,
  errors: displayedLines.value.filter(
    (l) => l.level === "error" || l.level === "fatal",
  ).length,
  warnings: displayedLines.value.filter((l) => l.level === "warn").length,
}));

// ─── Transform a PodLogLine from the API into our display format ────────────
function toDisplayLog(l: PodLogLine): ParsedLog {
  let time = "";
  if (l.timestamp) {
    try {
      const d = new Date(l.timestamp);
      time = d.toLocaleTimeString("en-US", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        fractionalSecondDigits: 3,
      });
    } catch {
      time = l.timestamp;
    }
  }

  // Detect level from log line content
  const levelMatch = (l.logLine || "").match(
    /\b(TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|FATAL|PANIC)\b/i,
  );
  const level = levelMatch
    ? levelMatch[1].toLowerCase().replace("warning", "warn")
    : "info";

  return {
    time,
    level,
    source: l.containerName || l.podName || props.podName || props.namespace || "unknown",
    body: l.logLine || "",
  };
}

function getLevelStyle(level: string) {
  const style = levelColors[level] || levelColors.info;
  return { backgroundColor: style.bg, color: style.color };
}

// ─── Build query params for kubernetesApi.getClusterLogs ────────────────────
function buildParams(fromTime?: string) {
  const params: Record<string, any> = { limit: tailLines.value };
  if (props.nodeMode && props.podName) {
    params.node = props.podName;
  } else if (props.namespaceMode && props.namespace) {
    // Namespace-only mode: all pods in namespace (also used for services)
    params.namespace = props.namespace;
  } else {
    if (props.podName) params.pod = props.podName;
    if (props.namespace) params.namespace = props.namespace;
    if (selectedContainer.value) params.container = selectedContainer.value;
  }
  if (fromTime) params.from = fromTime;
  return params;
}

// ─── Load logs (one-shot): try agent proxy first, fall back to ClickHouse ──
async function loadLogs() {
  stopStream();
  loading.value = true;
  error.value = "";
  logLines.value = [];
  lastSeenTimestamp = "";
  logSource.value = "";

  // For single-pod mode, try agent proxy first (live Kubernetes logs)
  if (props.podName && props.namespace && !props.nodeMode && !props.namespaceMode) {
    try {
      const agentLogs = await kubernetesApi.getPodLogsViaAgent(
        props.clusterId,
        props.namespace,
        props.podName,
        {
          container: selectedContainer.value || undefined,
          tailLines: tailLines.value,
        },
      );
      if (agentLogs.length > 0) {
        logLines.value = agentLogs.map(toDisplayLog);
        logSource.value = "agent";
        if (agentLogs.length > 0) {
          lastSeenTimestamp = agentLogs[agentLogs.length - 1].timestamp || "";
        }
        loading.value = false;
        scrollToBottom();
        return;
      }
    } catch {
      // Agent not available — fall back to ClickHouse
    }
  }

  // Fallback: ClickHouse historical logs
  try {
    const result = await kubernetesApi.getClusterLogs(
      props.clusterId,
      buildParams(),
    );
    const logs = (result.logs ?? []).map(toDisplayLog);
    logLines.value = logs;
    logSource.value = "clickhouse";
    if (result.logs?.length) {
      lastSeenTimestamp = result.logs[0].timestamp || "";
    }
  } catch (e: any) {
    error.value = e.message || "Failed to load logs";
  } finally {
    loading.value = false;
    scrollToBottom();
  }
}

// ─── SSE Streaming via Agent Proxy ─────────────────────────────────────────
function parseSSELine(raw: string): ParsedLog | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // SSE format: "data: <log line>" or plain text
  const line = trimmed.startsWith("data:") ? trimmed.slice(5).trim() : trimmed;
  if (!line || line === "[DONE]") return null;

  // Try to extract timestamp (2026-03-23T14:47:29.123Z ...)
  const tsMatch = line.match(/^(\d{4}-\d{2}-\d{2}T[\d:.]+Z?)\s+(.*)/);
  const timestamp = tsMatch?.[1] ?? new Date().toISOString();
  const body = tsMatch?.[2] ?? line;

  let time = "";
  try {
    const d = new Date(timestamp);
    time = d.toLocaleTimeString("en-US", {
      hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit",
      fractionalSecondDigits: 3,
    });
  } catch { time = timestamp; }

  const levelMatch = body.match(/\b(TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|FATAL|PANIC)\b/i);
  const level = levelMatch ? levelMatch[1].toLowerCase().replace("warning", "warn") : "info";

  return {
    time,
    level,
    source: selectedContainer.value || props.podName || props.namespace || "unknown",
    body,
  };
}

function startSSEStream() {
  if (!props.podName || !props.namespace) return false;

  const url = kubernetesApi.getPodLogStreamUrl(
    props.clusterId,
    props.namespace,
    props.podName,
    {
      container: selectedContainer.value || undefined,
      tailLines: tailLines.value,
    },
  );

  try {
    eventSource = new EventSource(url, { withCredentials: true });

    eventSource.onmessage = (event) => {
      const parsed = parseSSELine(event.data);
      if (!parsed) return;
      logLines.value.push(parsed);
      // Cap buffer
      if (logLines.value.length > 10000) {
        logLines.value = logLines.value.slice(-5000);
      }
      if (autoScroll.value) scrollToBottom();
    };

    // Also handle plain text stream (non-SSE lines)
    eventSource.addEventListener("log", (event: any) => {
      const parsed = parseSSELine(event.data);
      if (parsed) {
        logLines.value.push(parsed);
        if (autoScroll.value) scrollToBottom();
      }
    });

    eventSource.onerror = () => {
      // SSE connection lost — stop and show what we have
      if (streaming.value) {
        stopStream();
        if (logLines.value.length === 0) {
          error.value = "Agent log stream disconnected. Try Load for historical logs.";
        }
      }
    };

    eventSource.onopen = () => {
      loading.value = false;
      logSource.value = "agent";
    };

    return true;
  } catch {
    return false;
  }
}

// ─── Fallback: Polling via ClickHouse ──────────────────────────────────────
async function pollNewLogs() {
  try {
    const fromTime = lastSeenTimestamp
      ? new Date(new Date(lastSeenTimestamp).getTime() + 1).toISOString()
      : new Date(Date.now() - 60_000).toISOString();

    const result = await kubernetesApi.getClusterLogs(
      props.clusterId,
      buildParams(fromTime),
    );
    const newLogs = (result.logs ?? []).map(toDisplayLog);
    if (newLogs.length > 0) {
      logLines.value.push(...newLogs);
      if (logLines.value.length > 10000) {
        logLines.value = logLines.value.slice(-5000);
      }
      if (result.logs?.length) {
        lastSeenTimestamp = result.logs[result.logs.length - 1].timestamp || lastSeenTimestamp;
      }
      if (autoScroll.value) scrollToBottom();
    }
  } catch {
    // Silently retry on next poll
  }
}

function startStream() {
  stopStream();
  loading.value = true;
  error.value = "";
  logLines.value = [];
  streaming.value = true;
  lastSeenTimestamp = "";
  logSource.value = "";

  // For single-pod mode, try SSE via agent proxy first
  if (!props.nodeMode && !props.namespaceMode && props.podName && props.namespace) {
    const sseOk = startSSEStream();
    if (sseOk) return;
  }

  // Fallback: ClickHouse polling
  logSource.value = "clickhouse";
  kubernetesApi
    .getClusterLogs(props.clusterId, buildParams())
    .then((result) => {
      logLines.value = (result.logs ?? []).map(toDisplayLog);
      if (result.logs?.length) {
        lastSeenTimestamp = result.logs[result.logs.length - 1].timestamp || "";
      }
      loading.value = false;
      pollTimer = setInterval(pollNewLogs, POLL_INTERVAL_MS);
    })
    .catch((e: any) => {
      loading.value = false;
      error.value = e.message || "Failed to start log stream";
      streaming.value = false;
    });
}

function stopStream() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  streaming.value = false;
}

function toggleStream() {
  if (streaming.value) stopStream();
  else startStream();
}

function scrollToBottom() {
  nextTick(() => {
    if (terminalRef.value) {
      terminalRef.value.scrollTop = terminalRef.value.scrollHeight;
    }
  });
}

function downloadLogs() {
  const content = displayedLines.value
    .map((l) => `${l.time} ${l.level.toUpperCase()} [${l.source}] ${l.body}`)
    .join("\n");
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${props.podName || props.namespace || "k8s"}-logs.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

watch(
  () => [props.podName, props.namespace],
  () => {
    stopStream();
    logLines.value = [];
    error.value = "";
  },
);

onBeforeUnmount(() => {
  stopStream();
});
</script>

<template>
  <div style="display:flex;flex-direction:column;gap:12px;height:100%">
    <!-- Stream Controls -->
    <div style="padding:12px 16px;border:1px solid var(--border-subtle);border-radius:8px;background:var(--bg-card)">
      <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:8px">
          <TfoButton
            size="sm"
            :variant="streaming ? 'danger' : 'primary'"
            @click="toggleStream"
          >
            <template #icon>
              <Icon
                :icon="streaming ? 'carbon:pause-filled' : 'carbon:play-filled'"
              />
            </template>
            {{ streaming ? "Pause" : "Stream" }}
          </TfoButton>
          <TfoButton
            size="sm"
            :loading="loading && !streaming"
            @click="loadLogs"
          >
            <template #icon>
              <Icon icon="carbon:download" />
            </template>
            Load
          </TfoButton>
          <TfoBadge
            :status="streaming ? 'healthy' : 'degraded'"
            size="small"
          >
            <Icon
              :icon="streaming ? 'carbon:radio-button' : 'carbon:pause'"
            />
            {{ streaming ? "LIVE" : "PAUSED" }}
          </TfoBadge>
        </div>

        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:0.875rem;color:var(--text-muted)">Buffer:</span>
          <n-select
            v-model:value="tailLines"
            :options="tailOptions"
            size="small"
            style="width:120px"
          />
        </div>

        <div style="display:flex;align-items:center;gap:8px">
          <n-checkbox v-model:checked="autoScroll">
            <span style="font-size:0.875rem;color:var(--text-muted)">Auto-scroll</span>
          </n-checkbox>
        </div>

        <div style="display:flex;gap:8px;margin-left:auto">
          <TfoBadge
            v-if="logSource === 'agent'"
            status="healthy"
            size="small"
          >
            <Icon icon="carbon:terminal" />
            Live
          </TfoBadge>
          <TfoBadge
            v-else-if="logSource === 'clickhouse'"
            variant="info"
            size="small"
          >
            <Icon icon="carbon:data-base" />
            Historical
          </TfoBadge>
          <TfoBadge
            size="small"
          >
            <Icon icon="carbon:document" />
            {{ statsInfo.total }} logs
          </TfoBadge>
          <TfoBadge
            v-if="statsInfo.errors > 0"
            status="down"
            size="small"
          >
            <Icon icon="carbon:error" />
            {{ statsInfo.errors }} errors
          </TfoBadge>
          <TfoBadge
            v-if="statsInfo.warnings > 0"
            status="degraded"
            size="small"
          >
            <Icon icon="carbon:warning" />
            {{ statsInfo.warnings }} warnings
          </TfoBadge>
        </div>
      </div>

      <div style="display:flex;gap:12px;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid var(--border-subtle)">
        <n-select
          v-if="!nodeMode && !namespaceMode"
          v-model:value="selectedContainer"
          :options="containerOptions"
          size="small"
          style="width:160px"
          placeholder="Container"
        />
        <n-input
          v-model:value="searchQuery"
          size="small"
          placeholder="Filter logs..."
          clearable
          style="width:200px"
        >
          <template #prefix>
            <Icon icon="carbon:search" />
          </template>
        </n-input>
        <TfoButton
          size="sm"
          variant="ghost"
          :disabled="!searchQuery && !selectedContainer"
          @click="searchQuery = ''; selectedContainer = ''"
        >
          Clear filters
        </TfoButton>
        <TfoButton
          size="sm"
          variant="ghost"
          :disabled="logLines.length === 0"
          style="margin-left:auto"
          @click="downloadLogs"
        >
          <template #icon>
            <Icon icon="carbon:download" />
          </template>
        </TfoButton>
      </div>
    </div>

    <!-- Error -->
    <div
      v-if="error"
      style="padding:8px 12px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:4px;color:var(--tfo-error);font-size:0.8125rem;display:flex;align-items:center;gap:6px"
    >
      <Icon icon="carbon:warning-alt" /> {{ error }}
    </div>

    <!-- Log Stream -->
    <div
      ref="terminalRef"
      style="flex:1;min-height:220px;max-height:480px;overflow-y:auto;background:#1a1a2e;border:1px solid var(--border-subtle);border-radius:8px;padding:12px;font-family:'JetBrains Mono','Fira Code',monospace;font-size:0.75rem;line-height:1.6"
    >
      <!-- Empty State -->
      <div
        v-if="loading && logLines.length === 0"
        style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;min-height:180px;color:#6b7280"
      >
        <div class="tfo-loader" />
        <p>Loading logs...</p>
      </div>
      <div
        v-else-if="displayedLines.length === 0 && !loading"
        style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;min-height:180px;color:#6b7280"
      >
        <Icon
          icon="carbon:data-vis-4"
          style="font-size:48px;margin-bottom:12px;opacity:0.5"
        />
        <p>
          {{
            streaming
              ? "Waiting for logs..."
              : 'Click "Load" or "Stream" to fetch logs.'
          }}
        </p>
      </div>

      <!-- Log Entries -->
      <div
        v-else
        style="display:flex;flex-direction:column"
      >
        <div
          v-if="logLines.length > MAX_DISPLAY_LINES"
          style="display:flex;align-items:center;gap:8px;padding:8px 12px;margin-bottom:8px;background:rgba(59,130,246,0.1);border:1px solid rgba(59,130,246,0.3);border-radius:4px;color:#60a5fa;font-size:0.75rem;font-weight:500"
        >
          <Icon icon="carbon:information" />
          Showing latest {{ MAX_DISPLAY_LINES }} of
          {{ logLines.length }} logs ({{ logLines.length - MAX_DISPLAY_LINES }} older logs hidden)
        </div>

        <div
          v-for="(log, idx) in displayedLines"
          :key="idx"
          :style="{
            display: 'flex',
            alignItems: 'flex-start',
            padding: '4px 8px',
            borderRadius: '4px',
            background: (log.level === 'error' || log.level === 'fatal') ? 'rgba(239,68,68,0.1)' : 'transparent',
          }"
        >
          <span style="color:#6b7280;white-space:nowrap;margin-right:12px">{{ log.time }}</span>
          <span
            :style="{ ...getLevelStyle(log.level), padding: '2px 6px', borderRadius: '3px', fontWeight: '600', fontSize: '0.6875rem', whiteSpace: 'nowrap', marginRight: '12px' }"
          >
            {{ log.level.toUpperCase().padEnd(5) }}
          </span>
          <span style="color:#60a5fa;white-space:nowrap;margin-right:12px;min-width:150px">{{ log.source }}</span>
          <span style="color:#e5e7eb;word-break:break-word;flex:1">{{ log.body }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
