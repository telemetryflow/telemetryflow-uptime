<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import type { AuditLog } from "@/types/audit";
import { AuditTable, AuditDetail } from "./components";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";

const { t } = useI18n();

// ==================== DETAIL PANEL ====================

const showDetail = ref(false);
const selectedLog = ref<AuditLog | null>(null);

function handleShowDetail(log: AuditLog) {
  selectedLog.value = log;
  showDetail.value = true;
}
</script>

<template>
  <div class="audit-logs-view">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.audit.title')"
      icon="carbon:document-tasks"
      :subtitle="t('page.audit.subtitle')"
    />

    <!-- Stats + Charts + Data Table -->
    <AuditTable @show-detail="handleShowDetail" />

    <!-- Detail Drawer -->
    <AuditDetail
      v-model:show="showDetail"
      :log="selectedLog"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/audit/index.scss"></style>
