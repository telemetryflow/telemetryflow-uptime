<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { NAlert, NStatistic } from "naive-ui";

export interface TestResult {
  success: boolean;
  latencyMs: number;
  version?: string;
  serverInfo?: string;
  error?: string;
}

const props = defineProps<{
  result: TestResult | null;
  loading?: boolean;
}>();
</script>

<template>
  <div>
    <div v-if="loading" class="tfo-loader" />

    <template v-else-if="result">
      <NAlert
        v-if="result.success"
        type="success"
        title="Connection Successful"
      >
        <div style="display:flex;align-items:center;gap:16px;margin-top:8px">
          <NStatistic
            v-if="result.latencyMs !== undefined"
            label="Latency"
            :value="result.latencyMs"
          >
            <template #suffix>
              ms
            </template>
          </NStatistic>
          <NStatistic
            v-if="result.version"
            label="Version"
            :value="result.version"
          />
        </div>
        <div
          v-if="result.serverInfo"
          style="margin-top:8px;font-size:0.875rem;color:var(--text-muted)"
        >
          {{ result.serverInfo }}
        </div>
      </NAlert>

      <NAlert
        v-else
        type="error"
        title="Connection Failed"
      >
        <div style="margin-top:4px">
          {{ result.error ?? "Unknown error" }}
        </div>
        <div
          v-if="result.latencyMs !== undefined"
          style="margin-top:4px;font-size:0.875rem;color:var(--text-muted)"
        >
          Attempt duration: {{ result.latencyMs }}ms
        </div>
      </NAlert>
    </template>

    <div
      v-else
      style="text-align:center;color:var(--text-muted);padding:24px 0"
    >
      No connection test results yet
    </div>
  </div>
</template>
