<script setup lang="ts">
defineProps<{
  pageStatus: { color: string; bg: string; borderColor: string };
  statusInfo: { label: string; icon: string; color: string };
  title: string;
}>();
</script>

<template>
  <div
    class="status-banner"
    :style="{
      backgroundColor: pageStatus.bg,
      color: pageStatus.color,
      borderColor: pageStatus.borderColor,
    }"
  >
    <TfoIcon :icon="statusInfo.icon" />
    <span><strong>{{ statusInfo.label.toUpperCase() }}</strong> - {{ title }}</span>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
