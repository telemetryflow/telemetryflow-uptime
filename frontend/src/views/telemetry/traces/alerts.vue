<script setup lang="ts">
// Traces Alerts — alert rules + triggered history scoped to the TRACES
// signal (mirrors Logs Alerts), reachable from the traces tab rail.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import TracesAlertsTab from "./components/TracesAlertsTab.vue";
import TracesTabNav from "./components/TracesTabNav.vue";

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('telemetry.traces.alerts.title')"
      :subtitle="t('telemetry.traces.subtitle')"
    />

    <TracesTabNav />

    <TracesAlertsTab />
  </div>
</template>
