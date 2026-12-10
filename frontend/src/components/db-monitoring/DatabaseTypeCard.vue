<script setup lang="ts">
import { Icon } from "@iconify/vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import type { DatabaseTypeMetadata } from "@/types/db-monitoring-inventory";

const props = defineProps<{
  type: DatabaseTypeMetadata;
  selected?: boolean;
}>();

const emit = defineEmits<{
  select: [type: string];
}>();

const typeIcons: Record<string, string> = {
  mysql: "logos:mysql",
  mariadb: "logos:mariadb-icon",
  percona: "logos:mysql",
  postgresql: "logos:postgresql",
  mongodb: "logos:mongodb-icon",
  "mongodb-atlas": "logos:mongodb-icon",
  "rds-mysql": "logos:aws-rds",
  "rds-mariadb": "logos:aws-rds",
  "aurora-mysql": "logos:aws-aurora",
  "aurora-postgresql": "logos:aws-aurora",
  dynamodb: "logos:aws-dynamodb",
  clickhouse: "simple-icons:clickhouse",
  cockroachdb: "simple-icons:cockroachlabs",
  timescaledb: "simple-icons:timescale",
  sqlite3: "simple-icons:sqlite",
  mssql: "simple-icons:microsoftsqlserver",
};

function getIcon(type: string): string {
  return typeIcons[type] || "carbon:data-base";
}
</script>

<template>
  <TfoCard
    class="cursor-pointer transition-all duration-200"
    :style="selected ? { outline: '2px solid var(--primary)', outlineOffset: '2px' } : {}"
    @click="emit('select', type.type)"
  >
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:170px;padding:8px 4px">
      <!-- Uniform 48px brand icon. `color` only affects monochrome
           simple-icons:* marks (theme-aware); multi-color logos:* ignore it. -->
      <Icon
        :icon="getIcon(type.type)"
        width="48"
        height="48"
        style="color: var(--n-text-color)"
      />
      <span class="text-sm font-medium">{{ type.label }}</span>
      <div class="flex flex-wrap gap-1 justify-center">
        <TfoBadge
          v-if="type.category"
          size="tiny"
          variant="default"
        >
          {{ type.category }}
        </TfoBadge>
        <TfoBadge
          v-if="type.agentRequired"
          size="tiny"
          variant="warning"
        >
          Agent Required
        </TfoBadge>
      </div>
    </div>
  </TfoCard>
</template>
