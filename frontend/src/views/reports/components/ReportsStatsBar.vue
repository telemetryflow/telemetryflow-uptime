<script setup lang="ts">
import { useReports } from '../useReportsState';

const { statCards } = useReports();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(card, index) in statCards"
      :key="index"
      v-bind="card"
    />
  </div>
</template>
