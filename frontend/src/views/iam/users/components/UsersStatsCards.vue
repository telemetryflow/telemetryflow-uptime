<script setup lang="ts">
/**
 * Read-only summary KPI row for the IAM Users page.
 * Renders the four headline counts (total / active / verified / unverified).
 */
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";

defineProps<{
  total: number;
  activeCount: number;
  verifiedCount: number;
  unverifiedCount: number;
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      icon="group"
      accent="primary"
      value-color="#6366f1"
      :label="t('iam.users.stats.totalUsers')"
      :value="total"
    />
    <TfoStatCard
      icon="checkmark-filled"
      accent="success"
      value-color="#22c55e"
      :label="t('iam.users.stats.active')"
      :value="activeCount"
    />
    <TfoStatCard
      icon="email"
      accent="info"
      value-color="#0ea5e9"
      :label="t('iam.users.stats.verified')"
      :value="verifiedCount"
    />
    <TfoStatCard
      icon="warning-alt"
      accent="warning"
      value-color="#f59e0b"
      :label="t('iam.users.stats.unverified')"
      :value="unverifiedCount"
    />
  </div>
</template>
