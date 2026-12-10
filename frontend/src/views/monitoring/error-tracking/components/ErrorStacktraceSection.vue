<script setup lang="ts">
/**
 * ErrorStacktraceSection — renders an event's stacktrace frames with an
 * in-app/full toggle. In-app frames are highlighted; library frames are muted.
 * Grouped in one TfoSectionCard. No fabricated frames — shows the real set.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionCard, TfoBadge, TfoButton, TfoEmptyState } from "@/platform";
import type { ErrorEvent, ErrorFrame } from "@/api/error-tracking";

const props = defineProps<{
  event: ErrorEvent | null;
  loading: boolean;
}>();

const { t } = useI18n();
const inAppOnly = ref(true);

const hasInApp = computed(() => (props.event?.frames ?? []).some((f) => f.inApp));
const frames = computed<ErrorFrame[]>(() => {
  const all = props.event?.frames ?? [];
  if (inAppOnly.value && hasInApp.value) return all.filter((f) => f.inApp);
  return all;
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.detail.stacktrace')"
    icon="carbon:code"
  >
    <template #actions>
      <TfoButton
        v-if="hasInApp"
        variant="ghost"
        size="sm"
        @click="inAppOnly = !inAppOnly"
      >
        {{ inAppOnly ? t('monitoring.errorTracking.detail.showFull') : t('monitoring.errorTracking.detail.showInApp') }}
      </TfoButton>
    </template>

    <template v-if="event && frames.length">
      <div
        v-if="event.exceptionType"
        class="error-exception-head"
      >
        <span class="error-exception-type">{{ event.exceptionType }}</span>
        <span class="error-exception-msg">{{ event.exceptionMessage }}</span>
        <TfoBadge :variant="event.handled ? 'default' : 'error'">
          {{ event.handled ? t('monitoring.errorTracking.detail.handled') : t('monitoring.errorTracking.detail.unhandled') }}
        </TfoBadge>
        <TfoBadge
          v-if="!event.symbolicated"
          variant="warning"
        >
          {{ t('monitoring.errorTracking.detail.notSymbolicated') }}
        </TfoBadge>
      </div>
      <ol class="error-frames">
        <li
          v-for="(f, i) in frames"
          :key="`${f.module}-${f.function}-${i}`"
          class="error-frame"
          :class="{ 'error-frame--app': f.inApp }"
        >
          <span class="error-frame__fn">{{ f.function || '?' }}</span>
          <span class="error-frame__mod">{{ f.module }}</span>
          <span class="error-frame__loc">{{ f.filename }}<template v-if="f.lineno">:{{ f.lineno }}<template v-if="f.colno">:{{ f.colno }}</template></template></span>
          <TfoBadge
            v-if="f.inApp"
            variant="info"
          >
            {{ t('monitoring.errorTracking.detail.inApp') }}
          </TfoBadge>
        </li>
      </ol>
    </template>

    <TfoEmptyState
      v-else-if="!loading"
      icon="carbon:code"
      :title="t('monitoring.errorTracking.detail.noStacktrace.title')"
      :description="t('monitoring.errorTracking.detail.noStacktrace.description')"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/error-tracking/stacktrace.scss"></style>
