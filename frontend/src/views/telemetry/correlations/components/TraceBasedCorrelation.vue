<script setup lang="ts">
import {
  CorrelationsTraceCharts,
  CorrelationsTraceTable,
  useTraceBasedData,
} from "./trace-based";

const {
  traceIdInput,
  tracePagination,
  correlationsStore,
  recentCorrelatedTraces,
  traceColumns,
  logVolumeOption,
  latencyPercentileOption,
  searchByTraceId,
} = useTraceBasedData();
</script>

<template>
  <div class="trace-based-correlation">
    <CorrelationsTraceCharts
      :log-volume-option="logVolumeOption"
      :latency-percentile-option="latencyPercentileOption"
    />

    <CorrelationsTraceTable
      :columns="traceColumns"
      :data="recentCorrelatedTraces"
      :loading="correlationsStore.loading"
      :trace-id-input="traceIdInput"
      @update:trace-id-input="traceIdInput = $event"
      @search="searchByTraceId"
    />
  </div>
</template>
