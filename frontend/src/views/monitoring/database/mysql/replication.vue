<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { NEmpty } from "naive-ui";

const { t } = useI18n();
const route = useRoute();
const instanceId = computed(() => route.params.id as string);
</script>

<template>
  <div class="replication-view">
    <TfoPageHeader
      :title="t('monitoring.database.mysql.replicationPage.title')"
      :subtitle="t('monitoring.database.mysql.replicationPage.subtitle')"
      icon="carbon:replicate"
    />
    <TfoCard>
      <n-empty
        :description="t('monitoring.database.mysql.replication.empty')"
      />
    </TfoCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/replication.scss"></style>
