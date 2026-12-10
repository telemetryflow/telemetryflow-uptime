<script setup lang="ts">
import { NDrawer, NDrawerContent, NDivider } from 'naive-ui';
import { Icon } from '@iconify/vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import { formatDateTime } from '@/utils/format';
import type { AnomalyEvent } from '@/types/ai-intelligence';

const props = defineProps<{
  event: AnomalyEvent;
  visible: boolean;
  analyzeLoading: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'analyze', id: string): void;
}>();

function severityType(severity: string) {
  return severity === 'critical' ? 'error' : 'warning';
}

function scoreColor(score: number) {
  if (score >= 0.8) return '#ef4444';
  if (score >= 0.6) return '#f59e0b';
  return '#06b6d4';
}
</script>

<template>
  <NDrawer
    :show="visible"
    :width="480"
    placement="right"
    @update:show="(v) => !v && emit('close')"
  >
    <NDrawerContent
      :title="`Anomaly Event`"
      closable
    >
      <template #header>
        <div style="display:flex;align-items:center;gap:8px;font-weight:600">
          <Icon
            icon="carbon:anomaly-detection"
            style="font-size:20px;color:#f59e0b"
          />
          <span>Anomaly Event</span>
          <TfoBadge style="margin-left:auto">
            {{ event.severity.toUpperCase() }}
          </TfoBadge>
        </div>
      </template>

      <div style="padding:16px 0">
        <!-- Metric Info -->
        <div style="margin-bottom:4px">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:8px;display:flex;align-items:center">
            Metric
          </div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:600;margin-bottom:6px">
            {{ event.metricName }}
          </div>
          <div style="display:flex;gap:6px">
            <span style="background:var(--bg-secondary);border-radius:4px;padding:2px 8px;font-size:11px;color:var(--text-primary)">{{ event.signalType }}</span>
            <span style="background:var(--bg-secondary);border-radius:4px;padding:2px 8px;font-size:11px;color:var(--text-primary)">{{ event.detectionMethod }}</span>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-subtle);margin:12px 0">

        <!-- Score Stats -->
        <div style="margin-bottom:4px">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:8px">
            Detection Stats
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div style="background:var(--bg-secondary);border-radius:var(--radius-sm);padding:10px 12px">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Anomaly Score</div>
              <div
                style="font-size:20px;font-weight:700"
                :style="{ color: scoreColor(event.anomalyScore) }"
              >
                {{ event.anomalyScore.toFixed(3) }}
              </div>
            </div>
            <div style="background:var(--bg-secondary);border-radius:var(--radius-sm);padding:10px 12px">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Sigma Level</div>
              <div style="font-size:20px;font-weight:700">{{ event.sigmaLevel.toFixed(2) }}σ</div>
            </div>
            <div style="background:var(--bg-secondary);border-radius:var(--radius-sm);padding:10px 12px">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Z-Score</div>
              <div style="font-size:20px;font-weight:700">{{ event.zScore.toFixed(2) }}</div>
            </div>
            <div style="background:var(--bg-secondary);border-radius:var(--radius-sm);padding:10px 12px">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Correlated</div>
              <div style="font-size:20px;font-weight:700">{{ event.correlatedSignals.length }} signals</div>
            </div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-subtle);margin:12px 0">

        <!-- Values -->
        <div style="margin-bottom:4px">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:8px">
            Values
          </div>
          <div style="display:flex;align-items:center;gap:12px">
            <div style="flex:1;padding:12px;border-radius:var(--radius-md);text-align:center;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.2)">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Observed</div>
              <div style="font-size:16px;font-weight:700;font-family:'JetBrains Mono',monospace">{{ event.observedValue.toFixed(4) }}</div>
            </div>
            <div style="font-size:18px;color:var(--text-muted)">
              <Icon icon="carbon:arrow-right" />
            </div>
            <div style="flex:1;padding:12px;border-radius:var(--radius-md);text-align:center;background:rgba(59,130,246,0.08);border:1px solid rgba(59,130,246,0.2)">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Expected</div>
              <div style="font-size:16px;font-weight:700;font-family:'JetBrains Mono',monospace">{{ event.expectedValue.toFixed(4) }}</div>
            </div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-subtle);margin:12px 0">

        <!-- Time -->
        <div style="margin-bottom:4px">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:8px">
            Detected At
          </div>
          <div style="font-size:14px;color:var(--text-primary)">{{ formatDateTime(event.timestamp) }}</div>
        </div>

        <!-- LLM Analysis -->
        <template v-if="event.llmAnalysis">
          <hr style="border:none;border-top:1px solid var(--border-subtle);margin:12px 0">
          <div style="margin-bottom:4px">
            <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:8px;display:flex;align-items:center">
              <Icon icon="carbon:watson" style="margin-right:4px" />
              AI Analysis
            </div>
            <div style="font-size:14px;color:var(--text-primary);margin-bottom:12px;line-height:1.6">
              {{ event.llmAnalysis.summary }}
            </div>

            <div style="margin-bottom:12px">
              <div style="font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:4px">Root Causes</div>
              <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-primary);line-height:1.8">
                <li
                  v-for="(cause, i) in event.llmAnalysis.rootCauses"
                  :key="i"
                >
                  {{ cause }}
                </li>
              </ul>
            </div>

            <div style="margin-bottom:12px">
              <div style="font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:4px">Impact</div>
              <p style="font-size:13px;color:var(--text-primary);margin:0;line-height:1.6">{{ event.llmAnalysis.impact }}</p>
            </div>

            <div style="margin-bottom:12px">
              <div style="font-size:12px;font-weight:600;color:var(--text-primary);margin-bottom:4px">Recommendations</div>
              <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-primary);line-height:1.8">
                <li
                  v-for="(rec, i) in event.llmAnalysis.recommendations"
                  :key="i"
                >
                  {{ rec }}
                </li>
              </ul>
            </div>

            <div style="font-size:12px;color:var(--text-muted)">
              Confidence: <strong>{{ (event.llmAnalysis.confidence * 100).toFixed(0) }}%</strong>
            </div>
          </div>
        </template>

        <!-- Analyze Button -->
        <div style="margin-top:20px">
          <TfoButton
            variant="primary"
            style="width:100%"
            :disabled="analyzeLoading"
            @click="emit('analyze', event.id)"
          >
            <Icon icon="carbon:watson" style="margin-right:6px" />
            {{ event.llmAnalysis ? 'Re-analyze with AI' : 'Analyze with AI' }}
          </TfoButton>
          <p style="font-size:11px;color:var(--text-muted);text-align:center;margin-top:6px">
            Uses LLM to perform root cause analysis on this anomaly event
          </p>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>
