<script setup lang="ts">
import { onMounted, computed, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NCard, NTag, NButton, NSpace, NInput } from "naive-ui";
import { TfoPageHeader, TfoIcon } from '@/platform'
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { useDbMongodbCommunityStore } from "@/store/db-monitoring-mongodb-community";
import { timeCell } from "@/platform";

const { t } = useI18n();
const router = useRouter();
const store = useDbMongodbCommunityStore();

const totalInstances = computed(() => store.instances.length);
const healthyInstances = computed(() => store.instances.filter((i: any) => i.status === "healthy").length);
const warningInstances = computed(() => store.instances.filter((i: any) => i.status === "warning").length);
const criticalInstances = computed(() => store.instances.filter((i: any) => i.status !== "healthy" && i.status !== "warning").length);

onMounted(async () => {
  await store.fetchInstances();
});

function goToInstance(id: string) {
  router.push({ name: "DbInventoryDetail", params: { id } });
}

function goToOverview() {
  router.push({ name: "DbMongodbCommunityOverview" });
}

const columns = computed<any[]>(() => [
  { title: t("monitoring.database.mongodbCommunity.colAddress"), subtitle: t("monitoring.database.mongodbCommunity.colSub.instanceAddress"), key: "instanceAddress", minWidth: 220, ellipsis: { tooltip: true } },
  { title: t("monitoring.database.mongodbCommunity.colReplicaSet"), subtitle: t("monitoring.database.mongodbCommunity.colSub.replicaSet"), key: "replicaSet", width: 150, sorter: true },
  { title: t("monitoring.database.mongodbCommunity.colState"), subtitle: t("monitoring.database.mongodbCommunity.colSub.memberState"), key: "memberState", width: 130 },
  { title: t("monitoring.database.mongodbCommunity.colVersion"), subtitle: t("monitoring.database.mongodbCommunity.colSub.mongodbVersion"), key: "mongodbVersion", width: 150 },
  {
    title: t("monitoring.database.mongodbCommunity.colMongos"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.isMongos"),
    key: "isMongos",
    width: 120,
    render: (row: any) => (row.isMongos ? t("monitoring.database.mongodbCommunity.yes") : t("monitoring.database.mongodbCommunity.no")),
  },
  {
    title: t("monitoring.database.mongodbCommunity.colStatus"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.status"),
    key: "status",
    width: 120,
    render(row: any) {
      const type =
        row.status === "healthy"
          ? "success"
          : row.status === "warning"
            ? "warning"
            : "error";
      return h(NTag, { type, size: "small" }, { default: () => row.status });
    },
  },
  {
    title: t("monitoring.database.mongodbCommunity.colLastSeen"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.lastSeenAt"),
    key: "lastSeenAt",
    width: 180,
    render(row: any) {
      return row.lastSeenAt
        ? timeCell(row.lastSeenAt)
        : t("monitoring.database.mongodbCommunity.never");
    },
  },
]);
</script>

<template>
  <div class="mongodb-community-instances">
    <TfoPageHeader
      :title="t('monitoring.database.mongodbCommunity.instancesPage.title')"
      :subtitle="t('monitoring.database.mongodbCommunity.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <div class="page-header table-content">
      <h2>{{ t("monitoring.database.mongodbCommunity.instancesTitle") }}</h2>
      <n-button @click="goToOverview">
        <template #icon>
          <TfoIcon icon="carbon:arrow-left" />
        </template>
        {{ t("monitoring.database.mongodbCommunity.backToOverview") }}
      </n-button>
    </div>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.tableInstances')"
        :value="totalInstances"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.healthyLabel')"
        :value="healthyInstances"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.warning')"
        :value="warningInstances"
        icon="carbon:warning"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.critical')"
        :value="criticalInstances"
        icon="carbon:warning-alt"
        accent="error"
      />
    </div>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="mongodb-instances"
      :title="t('monitoring.database.mongodbCommunity.tableInstances')"
      icon="carbon:data-base"
      :scroll-x="1070"
      :columns="columns"
      :data="store.instances"
      :loading="store.loading"
      clickable
      @row-click="(row: any) => goToInstance(row.id)"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mongodb-community/MongodbCommunityInstanceListView.scss"></style>
