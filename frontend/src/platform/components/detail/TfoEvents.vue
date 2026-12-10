<script setup lang="ts">
// TfoEvents — events timeline for detail drawers/panels.
// Uses global .tfo-events-container / .tfo-no-events CSS from tfo-events.scss.

export interface TfoEvent {
  id?: string
  timestamp: string
  type: 'info' | 'warning' | 'error' | 'success' | 'default'
  message: string
  source?: string
  count?: number
}

interface Props {
  events: TfoEvent[]
  title?: string
  maxHeight?: number
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Events',
  maxHeight: 400,
})

const typeIcon: Record<TfoEvent['type'], string> = {
  info: 'carbon:information',
  warning: 'carbon:warning',
  error: 'carbon:error',
  success: 'carbon:checkmark-filled',
  default: 'carbon:event-schedule',
}

const typeColor: Record<TfoEvent['type'], 'success' | 'error' | 'info' | 'warning' | 'default'> = {
  info: 'info',
  warning: 'warning',
  error: 'error',
  success: 'success',
  default: 'default',
}

function formatTime(ts: string): string {
  try {
    return new Intl.DateTimeFormat('default', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(ts))
  } catch {
    return ts
  }
}
</script>

<template>
  <div class="tfo-events-container">
    <div class="tfo-events-container__head">
      <TfoIcon icon="carbon:event-schedule" :size="15" class="tfo-events-container__icon" />
      <span class="tfo-events-container__title">{{ title }}</span>
      <n-tag v-if="events.length" size="tiny" :bordered="false">{{ events.length }}</n-tag>
    </div>

    <div v-if="events.length > 0" :style="{ maxHeight: maxHeight + 'px', overflowY: 'auto' }">
      <n-timeline>
        <n-timeline-item
          v-for="(event, i) in events"
          :key="event.id ?? i"
          :type="typeColor[event.type]"
          :time="formatTime(event.timestamp)"
        >
          <template #icon>
            <TfoIcon :icon="typeIcon[event.type]" :size="14" />
          </template>
          <div class="tfo-event-item">
            <span class="tfo-event-item__msg">{{ event.message }}</span>
            <span v-if="event.source" class="tfo-event-item__source">{{ event.source }}</span>
            <n-tag v-if="event.count && event.count > 1" size="tiny" round :bordered="false">
              ×{{ event.count }}
            </n-tag>
          </div>
        </n-timeline-item>
      </n-timeline>
    </div>

    <div v-else class="tfo-no-events">
      <TfoIcon icon="carbon:event-schedule" :size="24" />
      <span>No events recorded</span>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/detail/TfoEvents.scss"></style>
