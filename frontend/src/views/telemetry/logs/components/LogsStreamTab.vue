<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoFilterSection, TfoCard, TfoSelect } from "@/platform";
import { NTag } from "naive-ui";
import { useLogsStore } from "@/store";
import type { LogLevel } from "@/types";
import { levelColors } from "@/utils";

const logsStore = useLogsStore();

const autoScroll = ref(true);
const bufferSize = ref(500);
const streamContainerRef = ref<HTMLElement | null>(null);

// Maximum lines to display in stream (100 lines)
const MAX_STREAM_LINES = 100;

// Limit displayed logs to 100 lines
const displayedStreamLogs = computed(() => {
  return filteredStreamLogs.value.slice(0, MAX_STREAM_LINES);
});

const levelOptions = [
  { label: "Trace", value: "trace" },
  { label: "Debug", value: "debug" },
  { label: "Info", value: "info" },
  { label: "Warn", value: "warn" },
  { label: "Error", value: "error" },
  { label: "Fatal", value: "fatal" },
];

const bufferOptions = [
  { label: "100 logs", value: 100 },
  { label: "500 logs", value: 500 },
  { label: "1000 logs", value: 1000 },
  { label: "5000 logs", value: 5000 },
];

const streamLevelFilter = ref<LogLevel[]>([]);
const streamServiceFilter = ref<string[]>([]);

const filteredStreamLogs = computed(() => {
  let logs = logsStore.recentLogs.slice(0, bufferSize.value);

  if (streamLevelFilter.value.length > 0) {
    logs = logs.filter((log) =>
      streamLevelFilter.value.includes(log.severityText),
    );
  }

  if (streamServiceFilter.value.length > 0) {
    logs = logs.filter((log) =>
      streamServiceFilter.value.includes(log.resource?.["service.name"] || ""),
    );
  }

  return logs;
});

const statsInfo = computed(() => ({
  total: displayedStreamLogs.value.length,
  errors: displayedStreamLogs.value.filter(
    (l) => l.severityText === "error" || l.severityText === "fatal",
  ).length,
  warnings: displayedStreamLogs.value.filter((l) => l.severityText === "warn")
    .length,
}));

function scrollToBottom() {
  if (autoScroll.value && streamContainerRef.value) {
    nextTick(() => {
      if (streamContainerRef.value) {
        streamContainerRef.value.scrollTop = 0;
      }
    });
  }
}

function handleToggleStreaming() {
  if (logsStore.isStreaming) {
    logsStore.stopStreaming();
  } else {
    logsStore.startStreaming();
  }
}

function getLevelStyle(level: LogLevel) {
  const style = levelColors[level] || levelColors.info;
  return {
    backgroundColor: style.bg,
    color: style.color,
  };
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const yyyy = date.getFullYear();
  const mm   = String(date.getMonth() + 1).padStart(2, "0");
  const dd   = String(date.getDate()).padStart(2, "0");
  const hh   = String(date.getHours()).padStart(2, "0");
  const min  = String(date.getMinutes()).padStart(2, "0");
  const ss   = String(date.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

// Watch for new logs and auto-scroll
watch(
  () => logsStore.recentLogs.length,
  () => {
    scrollToBottom();
  },
);

onMounted(() => {
  // Start streaming by default when entering stream tab
  if (!logsStore.isStreaming) {
    logsStore.startStreaming();
  }
});

onUnmounted(() => {
  // Optionally stop streaming when leaving
  // logsStore.stopStreaming();
});
</script>

<template>
  <div class="stream-tab">
    <!-- Stream Controls -->
    <TfoCard class="controls-card">
      <div class="controls-row">
        <div class="control-group">
          <n-button
            :type="logsStore.isStreaming ? 'warning' : 'success'"
            @click="handleToggleStreaming"
          >
            <template #icon>
              <TfoIcon
                :icon="
                  logsStore.isStreaming
                    ? 'pause-filled'
                    : 'play-filled'
                "
              />
            </template>
            {{ logsStore.isStreaming ? "Pause" : "Resume" }}
          </n-button>

          <n-tag
            :type="logsStore.isStreaming ? 'success' : 'warning'"
            size="small"
          >
            <template #icon>
              <TfoIcon
                :icon="
                  logsStore.isStreaming ? 'radio-button' : 'pause'
                "
              />
            </template>
            {{ logsStore.isStreaming ? "LIVE" : "PAUSED" }}
          </n-tag>
        </div>

        <div class="control-group">
          <span class="control-label">Buffer:</span>
          <TfoSelect
            v-model:value="bufferSize"
            :options="bufferOptions"
            size="small"
            class="tfo-control-w-sm"
          />
        </div>

        <div class="control-group">
          <n-checkbox v-model:checked="autoScroll">
            <span class="control-label">Auto-scroll</span>
          </n-checkbox>
        </div>

        <div class="stats-group">
          <n-tag
            type="default"
            size="small"
          >
            <template #icon>
              <TfoIcon icon="document" />
            </template>
            {{ statsInfo.total }} logs
          </n-tag>
          <n-tag
            v-if="statsInfo.errors > 0"
            type="error"
            size="small"
          >
            <template #icon>
              <TfoIcon icon="error" />
            </template>
            {{ statsInfo.errors }} errors
          </n-tag>
          <n-tag
            v-if="statsInfo.warnings > 0"
            type="warning"
            size="small"
          >
            <template #icon>
              <TfoIcon icon="warning" />
            </template>
            {{ statsInfo.warnings }} warnings
          </n-tag>
        </div>
      </div>

      <TfoFilterSection title="Filters" icon="filter">
        <TfoSelect
          v-model:value="streamLevelFilter"
          multiple
          placeholder="Filter by level"
          :options="levelOptions"
          size="small"
          class="tfo-control-w-md"
          clearable
        />
        <TfoSelect
          v-model:value="streamServiceFilter"
          multiple
          placeholder="Filter by service"
          :options="logsStore.services.map((s) => ({ label: s, value: s }))"
          size="small"
          class="tfo-control-w-md"
          clearable
        />
        <n-button
          size="small"
          quaternary
          :disabled="
            streamLevelFilter.length === 0 && streamServiceFilter.length === 0
          "
          @click="
            streamLevelFilter = [];
            streamServiceFilter = [];
          "
        >
          Clear filters
        </n-button>
      </TfoFilterSection>
    </TfoCard>

    <!-- Log Stream -->
    <div
      ref="streamContainerRef"
      class="stream-container"
    >
      <div
        v-if="displayedStreamLogs.length === 0"
        class="empty-state"
      >
        <TfoIcon
          icon="data-vis-4"
          class="empty-icon"
        />
        <p>
          {{
            logsStore.isStreaming
              ? "Waiting for logs..."
              : "Stream paused. Click Resume to continue."
          }}
        </p>
      </div>

      <div
        v-else
        class="log-entries"
      >
        <!-- Show indicator if there are more logs than displayed -->
        <div
          v-if="filteredStreamLogs.length > MAX_STREAM_LINES"
          class="more-logs-indicator"
        >
          <TfoIcon icon="information" />
          Showing latest {{ MAX_STREAM_LINES }} of
          {{ filteredStreamLogs.length }} logs ({{
            filteredStreamLogs.length - MAX_STREAM_LINES
          }}
          older logs hidden)
        </div>

        <div
          v-for="log in displayedStreamLogs"
          :key="log.id"
          class="log-entry"
          :class="{
            'error-entry':
              log.severityText === 'error' || log.severityText === 'fatal',
          }"
        >
          <span class="log-time">{{ formatTime(log.timestamp) }}</span>
          <span
            class="log-level"
            :style="getLevelStyle(log.severityText)"
          >
            {{ log.severityText.toUpperCase().padEnd(5) }}
          </span>
          <span class="log-service">{{
            (log.resource?.["service.name"] || "unknown").padEnd(20)
          }}</span>
          <span class="log-body">{{ log.body }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
