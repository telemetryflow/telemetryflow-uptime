<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoIcon, TfoCard } from "@/platform";

interface Props {
  metricsCount: number;
  logsCount: number;
  tracesCount: number;
  exemplarsCount: number;
  title?: string;
}

withDefaults(defineProps<Props>(), {
  metricsCount: 0,
  logsCount: 0,
  tracesCount: 0,
  exemplarsCount: 0,
  title: "Connected Signals",
});

const { t } = useI18n();
const router = useRouter();
</script>

<template>
  <TfoCard :title="title" size="small">
    <div class="signals-grid">
      <div class="signal-card" @click="router.push('/metrics')">
        <div class="signal-icon metric">
          <TfoIcon icon="chart-line" />
        </div>
        <div class="signal-info">
          <span class="signal-name">{{ t('telemetry.correlations.metrics') }}</span>
          <span class="signal-count"><strong>{{ metricsCount }}</strong> {{ t('telemetry.correlations.available') }}</span>
        </div>
      </div>

      <div class="signal-card" @click="router.push({ name: 'Logs' })">
        <div class="signal-icon log">
          <TfoIcon icon="document" />
        </div>
        <div class="signal-info">
          <span class="signal-name">{{ t('telemetry.correlations.logs') }}</span>
          <span class="signal-count"><strong>{{ logsCount }}</strong> {{ t('telemetry.correlations.inRange') }}</span>
        </div>
      </div>

      <div class="signal-card" @click="router.push('/traces')">
        <div class="signal-icon trace">
          <TfoIcon icon="flow" />
        </div>
        <div class="signal-info">
          <span class="signal-name">{{ t('telemetry.correlations.traces') }}</span>
          <span class="signal-count"><strong>{{ tracesCount }}</strong> {{ t('telemetry.correlations.inRange') }}</span>
        </div>
      </div>

      <div class="signal-card" @click="router.push('/exemplars')">
        <div class="signal-icon exemplar">
          <TfoIcon icon="link" />
        </div>
        <div class="signal-info">
          <span class="signal-name">{{ t('telemetry.correlations.exemplars') }}</span>
          <span class="signal-count"><strong>{{ exemplarsCount }}</strong> {{ t('telemetry.correlations.links') }}</span>
        </div>
      </div>
    </div>
  </TfoCard>
</template>
