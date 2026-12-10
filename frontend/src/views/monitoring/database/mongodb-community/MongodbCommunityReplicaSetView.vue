<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NDescriptions,
  NDescriptionsItem,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NStatistic,
} from "naive-ui";
import { TfoIcon , TfoCard} from '@/platform'
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { useDbMongodbCommunityStore } from "@/store/db-monitoring-mongodb-community";
import { timeCell } from "@/platform";

const { t } = useI18n();
const router = useRouter();
const store = useDbMongodbCommunityStore();
const selectedRsId = ref<string | null>(null);

const totalReplicaSets = computed(() => store.replicaSets.length);
const totalMembers = computed(() =>
  store.replicaSets.reduce((sum, rs: any) => sum + (rs.memberCount ?? 0), 0),
);
const healthyReplicaSets = computed(
  () => store.replicaSets.filter((rs: any) => rs.status === "healthy").length,
);
const unhealthyReplicaSets = computed(
  () => store.replicaSets.filter((rs: any) => rs.status !== "healthy").length,
);

onMounted(async () => {
  await store.fetchReplicaSets();
  if (store.replicaSets.length > 0) {
    selectedRsId.value = store.replicaSets[0].id;
    await store.fetchReplicaSetDetail(selectedRsId.value);
  }
});

function goBack() {
  router.push({ name: "DbMongodbCommunityOverview" });
}

async function selectReplicaSet(id: string) {
  selectedRsId.value = id;
  await store.fetchReplicaSetDetail(id);
}

const memberColumns = computed<any[]>(() => [
  { title: t("monitoring.database.mongodbCommunity.colAddress"), subtitle: t("monitoring.database.mongodbCommunity.colSub.instanceAddress"), key: "instanceAddress", minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: t("monitoring.database.mongodbCommunity.colState"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.memberState"),
    key: "memberState",
    width: 130,
    render(row: any) {
      const color =
        row.memberState === "PRIMARY"
          ? "success"
          : row.memberState === "SECONDARY"
            ? "info"
            : "warning";
      return h(
        TfoBadge,
        { variant: color },
        { default: () => row.memberState },
      );
    },
  },
  { title: t("monitoring.database.mongodbCommunity.colVersion"), subtitle: t("monitoring.database.mongodbCommunity.colSub.mongodbVersion"), key: "mongodbVersion", width: 150 },
  {
    title: t("monitoring.database.mongodbCommunity.colHealth"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.status"),
    key: "status",
    width: 130,
    render(row: any) {
      const type =
        row.status === "healthy"
          ? "success"
          : row.status === "warning"
            ? "warning"
            : "error";
      return h(TfoBadge, { variant: type }, { default: () => row.status });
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
  <div class="page mongodb-community-replica-set">
    <TfoPageHeader :title="t('monitoring.database.mongodbCommunity.replicaSetTopology')">
      <template #actions>
        <n-button @click="goBack">
          <template #icon>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('monitoring.database.mongodbCommunity.backToOverview') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalReplicaSets')"
        :value="totalReplicaSets"
        icon="carbon:replicate"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalMembers')"
        :value="totalMembers"
        icon="carbon:group"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.healthyLabel')"
        :value="healthyReplicaSets"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.unhealthy')"
        :value="unhealthyReplicaSets"
        icon="carbon:warning"
        accent="warning"
      />
    </div>

    <n-grid
      :cols="4"
      :x-gap="16"
      :y-gap="16"
    >
      <n-gi
        v-for="rs in store.replicaSets"
        :key="rs.id"
      >
        <tfo-card
          :title="rs.name"
          hoverable
          :class="{ selected: selectedRsId === rs.id }"
          style="cursor: pointer"
          @click="selectReplicaSet(rs.id)"
        >
          <template #actions>
            <TfoBadge :variant="rs.status === 'healthy' ? 'success' : 'warning'">
              {{ rs.status }}
            </TfoBadge>
          </template>
          <n-statistic
            :label="t('monitoring.database.mongodbCommunity.members')"
            :value="rs.memberCount"
          />
        </tfo-card>
      </n-gi>
    </n-grid>

    <tfo-card
      v-if="store.selectedReplicaSet"
      :title="t('monitoring.database.mongodbCommunity.replicaSetDetails')"
      style="margin-top: 16px"
    >
      <n-descriptions
        bordered
        :column="3"
      >
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.name')">
          {{
            store.selectedReplicaSet.name
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colStatus')">
          <TfoBadge
            :variant="
              store.selectedReplicaSet.status === 'healthy'
                ? 'success'
                : 'warning'
            "
          >
            {{ store.selectedReplicaSet.status }}
          </TfoBadge>
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.members')">
          {{
            store.selectedReplicaSet.memberCount
          }}
        </n-descriptions-item>
      </n-descriptions>

      <TfoDataTable
        style="margin-top: 16px"
        :scroll-x="810"
        :columns="memberColumns"
        :data="store.selectedReplicaSet.members"
      />
    </tfo-card>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mongodb-community/MongodbCommunityReplicaSetView.scss"></style>
