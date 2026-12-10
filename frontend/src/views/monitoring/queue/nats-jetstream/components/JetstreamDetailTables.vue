<script setup lang="ts">
import { ref } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoSectionCard } from "@/platform";
import type {
  JetStreamStreamRow,
  JetStreamConsumerRow,
} from "@/api/queue-nats-jetstream";

interface Props {
  streams: JetStreamStreamRow[];
  consumers: JetStreamConsumerRow[];
  streamColumns: DataTableColumns<JetStreamStreamRow>;
  consumerColumns: DataTableColumns<JetStreamConsumerRow>;
  loading?: boolean;
}
withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();
const streamsCollapsed = ref(false);
const consumersCollapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.streams')"
    icon="carbon:datastore"
    v-model:collapsed="streamsCollapsed"
  >
    <TfoDataTable
      :columns="streamColumns"
      :data="streams"
      :loading="loading"
      :scroll-x="960"
      :row-key="(row: JetStreamStreamRow) => row.name"
      searchable
      :search-keys="['name', 'storage']"
      show-count
      :count-label="t('monitoring.queue.shared.countStreams')"
      exportable
      export-filename="jetstream-instance-streams"
    />
  </TfoSectionCard>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.colConsumers')"
    icon="carbon:group"
    v-model:collapsed="consumersCollapsed"
  >
    <TfoDataTable
      :columns="consumerColumns"
      :data="consumers"
      :loading="loading"
      :scroll-x="740"
      :row-key="(row: JetStreamConsumerRow) => row.name"
      searchable
      :search-keys="['name', 'stream']"
      show-count
      :count-label="t('monitoring.queue.shared.countConsumers')"
      exportable
      export-filename="jetstream-instance-consumers"
    />
  </TfoSectionCard>
</template>
