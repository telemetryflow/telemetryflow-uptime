<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NText,
  NSpace,
} from "naive-ui";
import { TfoIcon, TfoPageHeader , TfoCard} from '@/platform'
import { useDbMongodbCommunityStore } from "@/store/db-monitoring-mongodb-community";

const { t } = useI18n();
const router = useRouter();
const store = useDbMongodbCommunityStore();

onMounted(async () => {
  await store.fetchShardingOverview();
});

function goBack() {
  router.push({ name: "DbMongodbCommunityOverview" });
}
</script>

<template>
  <div class="page mongodb-community-sharding">
    <TfoPageHeader
      :title="t('monitoring.database.mongodbCommunity.shardOverview')"
      icon="data-base"
    >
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
        :label="t('monitoring.database.mongodbCommunity.mongosInstances')"
        :value="store.shardingOverview?.mongosInstances?.length ?? 0"
        icon="carbon:router"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalShards')"
        :value="store.shardingOverview?.totalShards ?? 0"
        icon="carbon:partition-collection"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.shardedDatabases')"
        :value="store.shardingOverview?.databases?.length ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalChunks')"
        :value="store.shardingOverview?.mongosInstances?.length ?? 0"
        icon="carbon:cube"
        accent="primary"
      />
    </div>

    <tfo-card
      :title="t('monitoring.database.mongodbCommunity.shardingStatus')"
      style="margin-top: 16px"
    >
      <n-space vertical>
        <n-text
          v-if="
            !store.shardingOverview || store.shardingOverview.totalShards === 0
          "
        >
          {{ t('monitoring.database.mongodbCommunity.noShardingDetected') }}
        </n-text>
        <n-text v-else>
          {{ t('monitoring.database.mongodbCommunity.shardingEnabled', { count: store.shardingOverview.totalShards }) }}
        </n-text>
      </n-space>
    </tfo-card>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mongodb-community/MongodbCommunityShardingView.scss"></style>
