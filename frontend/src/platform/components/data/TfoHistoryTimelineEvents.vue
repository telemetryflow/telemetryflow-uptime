<script setup lang="ts">
// TfoHistoryTimelineEvents — plain event-stream timeline for detail drawers.
// REVAMPED to the standard "TFO Component Event History" appearance (the
// TfoEvents / .tfo-events-container look): an event-schedule header with a count
// tag, a NaiveUI timeline with per-type icons, and the shared .tfo-no-events
// empty state. Same TimelineEvent shape as before, so it stays a drop-in for
// every consumer (Operations right-panels, network, cache, queue, agent/vm).
import { NTag, NTimeline, NTimelineItem } from "naive-ui";

export type TimelineEventStatus =
  | "info"
  | "warning"
  | "error"
  | "success"
  | "default";

export interface TimelineEvent {
  id?: string;
  timestamp: string;
  type: TimelineEventStatus;
  message: string;
  source?: string;
  count?: number;
}

const props = withDefaults(
  defineProps<{
    events: TimelineEvent[];
    /** Header title (localized). Defaults to "Events". */
    title?: string;
    /** Header icon (carbon:*). Defaults to the event-schedule glyph. */
    icon?: string;
    /** Scroll cap for long streams. */
    maxHeight?: number;
    /** Localized empty-state text. */
    emptyText?: string;
  }>(),
  {
    title: "Events",
    icon: "carbon:event-schedule",
    maxHeight: 400,
    emptyText: "",
  },
);

// Per-type leaf icon (colored via NTimelineItem :type). Matches TfoEvents.
const TYPE_ICON: Record<TimelineEventStatus, string> = {
  info: "carbon:information",
  warning: "carbon:warning",
  error: "carbon:error",
  success: "carbon:checkmark-filled",
  default: "carbon:event-schedule",
};

function formatTime(ts: string): string {
  try {
    return new Intl.DateTimeFormat("default", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(ts));
  } catch {
    return ts;
  }
}
</script>

<template>
  <div class="tfo-events-container">
    <div class="tfo-events-container__head">
      <TfoIcon
        :icon="icon"
        :size="15"
        class="tfo-events-container__icon"
      />
      <span class="tfo-events-container__title">{{ title }}</span>
      <NTag
        v-if="events.length"
        size="tiny"
        :bordered="false"
      >{{ events.length }}</NTag>
    </div>

    <div
      v-if="events.length > 0"
      :style="{ maxHeight: maxHeight + 'px', overflowY: 'auto' }"
    >
      <NTimeline>
        <NTimelineItem
          v-for="(event, i) in events"
          :key="event.id ?? i"
          :type="event.type"
          :time="formatTime(event.timestamp)"
        >
          <template #icon>
            <TfoIcon
              :icon="TYPE_ICON[event.type]"
              :size="14"
            />
          </template>
          <div class="tfo-event-item">
            <span class="tfo-event-item__msg">{{ event.message }}</span>
            <span
              v-if="event.source"
              class="tfo-event-item__source"
            >{{ event.source }}</span>
            <NTag
              v-if="event.count && event.count > 1"
              size="tiny"
              round
              :bordered="false"
            >×{{ event.count }}</NTag>
          </div>
        </NTimelineItem>
      </NTimeline>
    </div>

    <div
      v-else
      class="tfo-no-events"
    >
      <TfoIcon
        icon="carbon:event-schedule"
        :size="24"
      />
      <span>{{ emptyText }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/detail/TfoEvents.scss"></style>
