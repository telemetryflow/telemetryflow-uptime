<script setup lang="ts">
import { useReports } from '../useReportsState';

const { scheduleStatCards } = useReports();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, index) in scheduleStatCards"
      :key="index"
      v-bind="card"
    />
  </div>
</template>
