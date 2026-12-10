<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { NTimeline, NTimelineItem } from "naive-ui";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { formatDateTime } from "@/utils/format";

const props = defineProps<{
  events: any[];
  title?: string;
}>();

const sortedEvents = computed(() => {
  return [...(props.events ?? [])].sort(
    (a, b) =>
      new Date(b.last_timestamp || b.lastTimestamp || 0).getTime() -
      new Date(a.last_timestamp || a.lastTimestamp || 0).getTime(),
  );
});

function formatTs(ts: string | number): string {
  if (!ts) return "-";
  return formatDateTime(ts);
}
</script>

<template>
  <div style="margin-top:8px">
    <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.875rem;margin-bottom:12px;color:var(--text-primary)">
      <Icon icon="carbon:event-schedule" />
      <span>{{ title || "Events" }}</span>
      <TfoBadge
        variant="info"
        size="small"
        style="margin-left:8px"
      >
        {{ sortedEvents.length }}
      </TfoBadge>
    </div>
    <div
      v-if="sortedEvents.length === 0"
      style="padding:32px;text-align:center;color:var(--text-muted)"
    >
      No events
    </div>
    <n-timeline v-else>
      <n-timeline-item
        v-for="(evt, idx) in sortedEvents"
        :key="idx"
        :type="evt.type === 'Warning' ? 'warning' : 'info'"
        :title="evt.reason"
        :time="formatTs(evt.last_timestamp || evt.lastTimestamp)"
      >
        <div style="font-size:0.8125rem;color:var(--text-muted);word-break:break-word">
          {{ evt.message }}
        </div>
        <div
          v-if="evt.count > 1"
          style="margin-top:4px"
        >
          <TfoBadge
            size="small"
            variant="info"
          >
            x{{ evt.count }}
          </TfoBadge>
        </div>
      </n-timeline-item>
    </n-timeline>
  </div>
</template>
