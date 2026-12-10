<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NTag } from "naive-ui";

const { t } = useI18n();
import type { RemediationAction } from "@/types/ai-intelligence";

defineProps<{ actions: RemediationAction[] }>();

function statusColor(status: string) {
  const map: Record<string, string> = {
    pending: "#94a3b8",
    executing: "#3b82f6",
    completed: "#22c55e",
    failed: "#ef4444",
    skipped: "#64748b",
  };
  return map[status] ?? "#94a3b8";
}

function actionIcon(type: string) {
  const map: Record<string, string> = {
    investigate: "carbon:search",
    manual: "carbon:user-activity",
    scale: "carbon:scales",
    restart: "carbon:restart",
    "config-change": "carbon:settings",
    "alert-suppress": "carbon:notification-off",
    runbook: "carbon:document-tasks",
  };
  return map[type] ?? "carbon:document";
}
</script>

<template>
  <div style="display:flex;flex-direction:column">
    <div
      v-for="(action, idx) in actions"
      :key="action.id"
      style="display:flex;gap:12px"
    >
      <div style="display:flex;flex-direction:column;align-items:center">
        <div
          :style="{
            background: statusColor(action.status),
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: '0',
          }"
        >
          <TfoIcon
            :icon="actionIcon(action.actionType)"
            :size="12"
            color="#fff"
          />
        </div>
        <div
          v-if="idx < actions.length - 1"
          style="flex:1;width:2px;background:var(--n-border-color);min-height:16px"
        />
      </div>

      <div style="flex:1;padding-bottom:16px">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px">
          <span style="font-weight:600;opacity:0.5;font-size:12px">{{ action.sequenceOrder }}.</span>
          <span style="font-weight:500">{{ action.title }}</span>
          <NTag
            :color="{ color: statusColor(action.status) + '22', textColor: statusColor(action.status), borderColor: statusColor(action.status) }"
            size="small"
            style="margin-left:8px"
          >
            {{ action.status }}
          </NTag>
          <NTag
            size="small"
            style="margin-left:4px;opacity:0.7"
          >
            {{ action.actionType }}
          </NTag>
        </div>
        <p
          v-if="action.description"
          style="font-size:13px;opacity:0.75;margin:4px 0 0"
        >
          {{ action.description }}
        </p>
        <p
          v-if="action.failureReason"
          style="font-size:12px;color:#ef4444;margin:4px 0 0"
        >
          {{ action.failureReason }}
        </p>
        <div
          v-if="action.parameters && Object.keys(action.parameters).length"
          style="margin-top:6px;font-size:11px;background:var(--n-code-color);border-radius:4px;padding:6px 10px;overflow-x:auto"
        >
          <code>{{ JSON.stringify(action.parameters, null, 2) }}</code>
        </div>
      </div>
    </div>

    <div
      v-if="!actions.length"
      style="color:var(--n-text-color-3);font-size:13px"
    >
      {{ t('aiIntelligence.correctiveMaintenance.actionTimeline.empty') }}
    </div>
  </div>
</template>
