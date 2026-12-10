<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NSpace,
  NDescriptions,
  NDescriptionsItem,
  NText,
} from "naive-ui";
import { TfoIcon, TfoCard, TfoSelect } from '@/platform'
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useDbMongodbCommunityStore } from "@/store/db-monitoring-mongodb-community";

const { t } = useI18n();
const router = useRouter();
const store = useDbMongodbCommunityStore();
const layoutStore = useLayoutStore();
const selectedInstanceId = ref<string | null>(null);
const selectedCollection = ref<any>(null);

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    selectedInstanceId.value = store.instances[0].id;
    await loadCollections();
  }
});

async function loadCollections() {
  if (!selectedInstanceId.value) return;
  await store.fetchCollections(selectedInstanceId.value);
}

function goBack() {
  router.push({ name: "DbMongodbCommunityOverview" });
}

async function showCollectionDetail(col: any) {
  selectedCollection.value = col;
  layoutStore.toggleDetailPanel(true);
  if (selectedInstanceId.value) {
    await store.fetchIndexes(
      selectedInstanceId.value,
      col.database,
      col.collection,
    );
  }
}

const instanceOptions = computed(() =>
  store.instances.map((inst) => ({
    label: inst.instanceAddress,
    value: inst.id,
  })),
);

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

const collectionColumns = computed<any[]>(() => [
  { title: t("monitoring.database.mongodbCommunity.colDatabase"), subtitle: t("monitoring.database.mongodbCommunity.colSub.database"), key: "database", minWidth: 220 },
  { title: t("monitoring.database.mongodbCommunity.colCollection"), subtitle: t("monitoring.database.mongodbCommunity.colSub.collection"), key: "collection", width: 150 },
  {
    title: t("monitoring.database.mongodbCommunity.colDocuments"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.documentCount"),
    key: "documentCount",
    width: 120,
    align: "right" as const,
    sorter: (a: any, b: any) => a.documentCount - b.documentCount,
  },
  {
    title: t("monitoring.database.mongodbCommunity.colDataSize"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.dataSize"),
    key: "dataSize",
    width: 120,
    align: "right" as const,
    render: (r: any) => formatBytes(r.dataSize),
    sorter: (a: any, b: any) => a.dataSize - b.dataSize,
  },
  {
    title: t("monitoring.database.mongodbCommunity.colIndexSize"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.indexSize"),
    key: "indexSize",
    width: 120,
    align: "right" as const,
    render: (r: any) => formatBytes(r.indexSize),
    sorter: (a: any, b: any) => a.indexSize - b.indexSize,
  },
  {
    title: t("monitoring.database.mongodbCommunity.colAvgDocSize"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.avgDocSize"),
    key: "avgDocSize",
    width: 120,
    align: "right" as const,
    render: (r: any) => formatBytes(r.avgDocSize),
  },
  { title: t("monitoring.database.mongodbCommunity.colIndexes"), subtitle: t("monitoring.database.mongodbCommunity.colSub.indexCount"), key: "indexCount", width: 110, align: "center" as const },
]);

const indexColumns = computed<any[]>(() => [
  { title: t("monitoring.database.mongodbCommunity.colIndexName"), subtitle: t("monitoring.database.mongodbCommunity.colSub.name"), key: "name", minWidth: 220 },
  {
    title: t("monitoring.database.mongodbCommunity.colSize"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.size"),
    key: "size",
    width: 130,
    align: "right" as const,
    render: (r: any) => formatBytes(r.size),
  },
  { title: t("monitoring.database.mongodbCommunity.colAccesses"), subtitle: t("monitoring.database.mongodbCommunity.colSub.accesses"), key: "accesses", width: 140, align: "right" as const },
  {
    title: t("monitoring.database.mongodbCommunity.colHitRatio"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.hitRatio"),
    key: "hitRatio",
    width: 130,
    align: "right" as const,
    render: (r: any) => (r.hitRatio * 100).toFixed(1) + "%",
  },
]);

const totalDataSize = computed(() =>
  store.collections.reduce((sum, c) => sum + c.dataSize, 0),
);
const totalIndexSize = computed(() =>
  store.collections.reduce((sum, c) => sum + c.indexSize, 0),
);
const totalDocs = computed(() =>
  store.collections.reduce((sum, c) => sum + c.documentCount, 0),
);

// KPI strip (Card Stat Panel small — 2×2) for the selected collection.
const kpiCards = computed(() => {
  const c = selectedCollection.value;
  if (!c) return [];
  return [
    {
      label: t("monitoring.database.mongodbCommunity.colDocuments"),
      value: (c.documentCount ?? 0).toLocaleString(),
      icon: "carbon:document",
      valueColor: "#3b82f6",
    },
    {
      label: t("monitoring.database.mongodbCommunity.colDataSize"),
      value: formatBytes(c.dataSize ?? 0),
      icon: "carbon:data-base",
      valueColor: "#0ea5e9",
    },
    {
      label: t("monitoring.database.mongodbCommunity.colIndexes"),
      value: c.indexCount ?? 0,
      icon: "carbon:list",
      valueColor: "#8b5cf6",
    },
    {
      label: t("monitoring.database.mongodbCommunity.colAvgDocSize"),
      value: formatBytes(c.avgDocSize ?? 0),
      icon: "carbon:ruler",
      valueColor: "#10b981",
    },
  ];
});
</script>

<template>
  <div class="page mongodb-community-collections">
    <TfoPageHeader :title="t('monitoring.database.mongodbCommunity.collectionExplorer')">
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
        :label="t('monitoring.database.mongodbCommunity.collections')"
        :value="store.collections.length"
        icon="carbon:table-split"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalDocuments')"
        :value="totalDocs.toLocaleString()"
        icon="carbon:document"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalData')"
        :value="formatBytes(totalDataSize)"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.totalIndexSize')"
        :value="formatBytes(totalIndexSize)"
        icon="carbon:list"
        accent="primary"
      />
    </div>

    <n-space
      align="center"
      style="margin-bottom: 16px"
    >
      <n-text>{{ t('monitoring.database.mongodbCommunity.instanceLabel') }}:</n-text>
      <TfoSelect
        v-model:value="selectedInstanceId"
        :options="instanceOptions"
        :placeholder="t('monitoring.database.mongodbCommunity.selectInstance')"
        style="width: 400px"
        @update:value="loadCollections"
      />
    </n-space>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="mongodb-collections"
      :title="t('monitoring.database.mongodbCommunity.collections')"
      icon="carbon:table-split"
      :scroll-x="960"
      :columns="collectionColumns"
      :data="store.collections"
      :loading="store.loading"
      clickable
      @row-click="(row: any) => showCollectionDetail(row)"
    />

    <TfoDetailPanel
      v-if="layoutStore.detailPanelOpen"
      :title="
        selectedCollection
          ? selectedCollection.database + '.' + selectedCollection.collection
          : t('monitoring.database.mongodbCommunity.collectionDetail')
      "
    >
      <template
        v-if="selectedCollection"
        #stats
      >
        <TfoStatCard
          v-for="c in kpiCards"
          :key="c.label"
          size="small"
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :value-color="c.valueColor"
        />
      </template>

      <n-descriptions
        v-if="selectedCollection"
        bordered
        :column="2"
      >
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colDatabase')">
          {{
            selectedCollection.database
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colCollection')">
          {{
            selectedCollection.collection
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colDocuments')">
          {{
            selectedCollection.documentCount.toLocaleString()
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colDataSize')">
          {{
            formatBytes(selectedCollection.dataSize)
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colIndexSize')">
          {{
            formatBytes(selectedCollection.indexSize)
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colAvgDocSize')">
          {{
            formatBytes(selectedCollection.avgDocSize)
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.indexCount')">
          {{
            selectedCollection.indexCount
          }}
        </n-descriptions-item>
      </n-descriptions>

      <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="mongodb-collections"
        :title="t('monitoring.database.mongodbCommunity.indexes')"
        icon="carbon:list"
        style="margin-top: 16px"
        :scroll-x="620"
        :columns="indexColumns"
        :data="store.indexes"
      />
    
    <!-- Standard footer — Close (TFO button standard) -->
    <template #foot>
      <n-button
        type="primary"
        ghost
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </n-button>
    </template>
</TfoDetailPanel>
  </div>
</template>
