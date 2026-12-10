<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { TfoPageHeader } from "@/platform";
import { useCorrectiveMaintenanceData } from "./useCorrectiveMaintenanceData";
import {
  CorrectiveMaintenancePlansTable,
  RemediationApprovalModal,
  RemediationTriggerModal,
  RemediationPlanDetail,
} from "./components";

const {
  store,
  canWrite,
  showApprovalModal,
  showTriggerModal,
  showDetail,
  approvalAction,
  statCards,
  paginationConfig,
  columns,
  handleApprovalDone,
  handleGenerated,
} = useCorrectiveMaintenanceData();

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiIntelligence.correctiveMaintenance.title')"
      :subtitle="t('aiIntelligence.correctiveMaintenance.subtitle')"
      icon="carbon:tools"
    />

    <div class="grid grid--stats">
      <TfoStatCard
        v-for="card in statCards"
        :key="card.label"
        v-bind="card"
      />
    </div>

    <CorrectiveMaintenancePlansTable
      :plans="store.plans"
      :loading="store.plansLoading"
      :can-write="canWrite"
      :columns="columns"
      :pagination-config="paginationConfig"
      @generate="showTriggerModal = true"
    />

    <RemediationApprovalModal
      v-if="showApprovalModal"
      :plan="store.selectedPlan"
      :action="approvalAction"
      :loading="store.planActionLoading"
      @confirm="handleApprovalDone"
      @cancel="showApprovalModal = false"
    />

    <RemediationTriggerModal
      v-if="showTriggerModal"
      @generated="handleGenerated"
      @cancel="showTriggerModal = false"
    />

    <RemediationPlanDetail
      v-if="showDetail"
      :plan="store.selectedPlan"
      @close="showDetail = false"
    />
  </div>
</template>
