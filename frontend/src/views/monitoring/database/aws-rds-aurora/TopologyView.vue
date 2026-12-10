<script setup lang="ts">
import { computed, onMounted, h } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { NCard, NSpin, NEmpty, NDescriptions, NDescriptionsItem, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { TfoPageHeader, TfoStatCard, TfoSectionCard } from '@/platform';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';

const route = useRoute();
const { t } = useI18n();
const store = useDbAwsRdsAuroraStore();

onMounted(async () => {
  const id = route.params.id as string;
  if (id) await store.fetchTopology(id);
});

const topology = computed(() => store.topology);
const loading = computed(() => store.loadingTopology);

const writerRows = computed(() => (topology.value?.writer ? [topology.value.writer] : []));
const readerRows = computed(() => topology.value?.readers ?? []);
const endpointRows = computed(() =>
  (topology.value?.endpoints ?? []).map((ep, idx) => ({ ...ep, id: String(idx) })),
);

const statusTag = (status: string) =>
  h(
    NTag,
    { type: status === 'available' ? 'success' : 'warning', size: 'small', bordered: false },
    () => status,
  );

const instanceColumns = computed<DataTableColumns<any>>(() => [
  {
    title: t('monitoring.database.awsRdsAurora.topology.instance'),
    subtitle: t('monitoring.database.awsRdsAurora.topology.instanceSub'),
    key: 'instanceIdentifier',
    minWidth: 200,
  },
  {
    title: t('monitoring.database.awsRdsAurora.topology.class'),
    subtitle: t('monitoring.database.awsRdsAurora.topology.classSub'),
    key: 'instanceClass',
    width: 160,
  },
  {
    title: t('monitoring.database.awsRdsAurora.topology.az'),
    subtitle: t('monitoring.database.awsRdsAurora.topology.azSub'),
    key: 'availabilityZone',
    width: 140,
  },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.awsRdsAurora.topology.statusSub'),
    key: 'status',
    width: 120,
    render: (row) => statusTag(row.status),
  },
]);

const endpointColumns = computed<DataTableColumns<any>>(() => [
  {
    title: t('monitoring.database.awsRdsAurora.topology.endpoint'),
    subtitle: t('monitoring.database.awsRdsAurora.topology.endpointSub'),
    key: 'endpoint',
    minWidth: 320,
  },
  {
    title: t('monitoring.database.shared.type'),
    subtitle: t('monitoring.database.awsRdsAurora.topology.typeSub'),
    key: 'type',
    width: 140,
    render: (row) => h(NTag, { size: 'small', bordered: false }, () => row.type),
  },
]);
</script>

<template>
  <div class="p-6">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsAurora.topologyPage.title')"
      :subtitle="t('monitoring.database.awsRdsAurora.topologyPage.subtitle')"
      icon="carbon:network-3"
    />

    <NSpin :show="loading">
      <div
        v-if="topology"
        class="grid grid--stats"
      >
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.topology.writerCount')"
          :value="writerRows.length ?? 0"
          icon="carbon:edit"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.topology.readerCount')"
          :value="readerRows.length ?? 0"
          icon="carbon:book"
          accent="info"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.topology.endpointCount')"
          :value="endpointRows.length ?? 0"
          icon="carbon:network-3"
          accent="success"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.availabilityZones')"
          :value="topology.availabilityZones?.length ?? 0"
          icon="carbon:data-center"
          accent="warning"
        />
      </div>

      <TfoCard :title="t('monitoring.database.awsRdsAurora.topology.title')">
        <template v-if="topology">
          <NDescriptions
            bordered
            :column="2"
            class="mb-4"
          >
            <NDescriptionsItem :label="t('monitoring.database.shared.cluster')">
              {{ topology.clusterIdentifier }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.shared.engine')">
              {{ topology.engineType }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.shared.status')">
              <NTag :type="topology.clusterStatus === 'available' ? 'success' : 'warning'">
                {{ topology.clusterStatus }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.shared.availabilityZones')">
              {{ topology.availabilityZones?.join(', ') }}
            </NDescriptionsItem>
          </NDescriptions>

          <TfoSectionCard
            :title="t('monitoring.database.shared.writer')"
            icon="carbon:edit"
          >
            <TfoDataTable
              :columns="instanceColumns"
              :data="writerRows"
              :scroll-x="620"
              show-count
              :count-label="t('monitoring.database.shared.records')"
              exportable
              export-filename="aws-rds-aurora-topology-writer"
            />
          </TfoSectionCard>

          <TfoSectionCard
            :title="t('monitoring.database.awsRdsAurora.topology.readers')"
            icon="carbon:book"
          >
            <TfoDataTable
              :columns="instanceColumns"
              :data="readerRows"
              :scroll-x="620"
              show-count
              :count-label="t('monitoring.database.shared.records')"
              searchable
              exportable
              export-filename="aws-rds-aurora-topology-readers"
            />
          </TfoSectionCard>

          <TfoSectionCard
            :title="t('monitoring.database.awsRdsAurora.topology.endpoints')"
            icon="carbon:network-3"
          >
            <TfoDataTable
              :columns="endpointColumns"
              :data="endpointRows"
              :scroll-x="460"
              show-count
              :count-label="t('monitoring.database.shared.records')"
              exportable
              export-filename="aws-rds-aurora-topology-endpoints"
            />
          </TfoSectionCard>
        </template>
        <NEmpty
          v-else
          :description="t('monitoring.database.awsRdsAurora.topology.noTopologyData')"
        />
      </TfoCard>
    </NSpin>
  </div>
</template>
