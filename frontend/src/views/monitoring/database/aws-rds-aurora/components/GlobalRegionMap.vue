<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { NCard, NSpace, NTag, NTooltip } from 'naive-ui';
import { TfoIcon } from '@/platform'
import type { GlobalSecondaryCluster } from '@/types/db-monitoring-aws-rds-aurora';

const props = defineProps<{
  primaryRegion: string;
  secondaryClusters: GlobalSecondaryCluster[];
  replicationStatus?: string;
}>();

const { t } = useI18n();

interface RegionPosition {
  name: string;
  x: number;
  y: number;
  label: string;
}

const regionPositions: Record<string, RegionPosition> = {
  'us-east-1': { name: 'us-east-1', x: 180, y: 140, label: 'US East (N. Virginia)' },
  'us-west-2': { name: 'us-west-2', x: 80, y: 130, label: 'US West (Oregon)' },
  'eu-west-1': { name: 'eu-west-1', x: 370, y: 100, label: 'EU (Ireland)' },
  'eu-central-1': { name: 'eu-central-1', x: 400, y: 115, label: 'EU (Frankfurt)' },
  'ap-southeast-3': { name: 'ap-southeast-3', x: 550, y: 190, label: 'AP (Singapore)' },
  'ap-northeast-1': { name: 'ap-northeast-1', x: 600, y: 140, label: 'AP (Tokyo)' },
};

const primary = computed(() => regionPositions[props.primaryRegion] || { name: props.primaryRegion, x: 180, y: 140, label: props.primaryRegion });

const secondaries = computed(() =>
  props.secondaryClusters.map(sc => ({
    ...sc,
    pos: regionPositions[sc.region] || { name: sc.region, x: 400, y: 180, label: sc.region },
  }))
);

const mapWidth = 700;
const mapHeight = 280;

function lagColor(lagMs?: number): string {
  if (lagMs === undefined) return '#8a8a8a';
  if (lagMs < 50) return '#18a058';
  if (lagMs < 100) return '#f0a020';
  return '#d03050';
}
</script>

<template>
  <TfoCard
    :title="t('monitoring.database.awsRdsAurora.global.globalDbReplication')"
    size="small"
  >
    <div class="global-map">
      <svg
        :width="mapWidth"
        :height="mapHeight"
        viewBox="0 0 700 280"
      >
        <!-- Background world outline (simplified) -->
        <rect
          x="0"
          y="0"
          :width="mapWidth"
          :height="mapHeight"
          fill="rgba(0,0,0,0.02)"
          rx="8"
        />

        <!-- Replication arrows from primary to secondaries -->
        <template
          v-for="sec in secondaries"
          :key="sec.clusterId"
        >
          <line
            :x1="primary.x"
            :y1="primary.y"
            :x2="sec.pos.x"
            :y2="sec.pos.y"
            :stroke="lagColor(sec.replicationLagMs)"
            stroke-width="2"
            stroke-dasharray="6 3"
            opacity="0.6"
          />
          <!-- Arrow label (lag) -->
          <text
            :x="(primary.x + sec.pos.x) / 2"
            :y="(primary.y + sec.pos.y) / 2 - 6"
            text-anchor="middle"
            :fill="lagColor(sec.replicationLagMs)"
            font-size="10"
            font-weight="600"
          >
            {{ sec.replicationLagMs !== undefined ? sec.replicationLagMs + 'ms' : '--' }}
          </text>
        </template>

        <!-- Primary region marker -->
        <g>
          <circle
            :cx="primary.x"
            :cy="primary.y"
            r="24"
            fill="#18a058"
            opacity="0.15"
          />
          <circle
            :cx="primary.x"
            :cy="primary.y"
            r="16"
            fill="#18a058"
            opacity="0.3"
          />
          <circle
            :cx="primary.x"
            :cy="primary.y"
            r="8"
            fill="#18a058"
          />
          <text
            :x="primary.x"
            :y="primary.y + 40"
            text-anchor="middle"
            fill="#18a058"
            font-size="10"
            font-weight="700"
          >
            {{ t('monitoring.database.awsRdsAurora.global.primaryMarker') }}
          </text>
          <text
            :x="primary.x"
            :y="primary.y + 52"
            text-anchor="middle"
            fill="#666"
            font-size="9"
          >
            {{ primary.label }}
          </text>
        </g>

        <!-- Secondary region markers -->
        <g
          v-for="sec in secondaries"
          :key="sec.clusterId"
        >
          <circle
            :cx="sec.pos.x"
            :cy="sec.pos.y"
            r="20"
            fill="#2080f0"
            opacity="0.12"
          />
          <circle
            :cx="sec.pos.x"
            :cy="sec.pos.y"
            r="12"
            fill="#2080f0"
            opacity="0.3"
          />
          <circle
            :cx="sec.pos.x"
            :cy="sec.pos.y"
            r="6"
            fill="#2080f0"
          />
          <text
            :x="sec.pos.x"
            :y="sec.pos.y + 36"
            text-anchor="middle"
            fill="#2080f0"
            font-size="10"
            font-weight="600"
          >
            {{ t('monitoring.database.awsRdsAurora.global.secondaryMarker') }}
          </text>
          <text
            :x="sec.pos.x"
            :y="sec.pos.y + 48"
            text-anchor="middle"
            fill="#666"
            font-size="9"
          >
            {{ sec.pos.label }}
          </text>
        </g>
      </svg>
    </div>

    <!-- Region list table -->
    <div class="region-list">
      <div class="region-row region-header">
        <span>{{ t('monitoring.database.shared.region') }}</span>
        <span>{{ t('monitoring.database.awsRdsAurora.global.role') }}</span>
        <span>{{ t('monitoring.database.shared.status') }}</span>
        <span>{{ t('monitoring.database.awsRdsAurora.global.replicationLag') }}</span>
      </div>
      <div class="region-row primary-row">
        <NSpace
          align="center"
          :size="6"
        >
          <div class="region-dot primary-dot" />
          <span class="font-medium">{{ primary.label }}</span>
        </NSpace>
        <NTag
          type="success"
          size="small"
          :bordered="false"
        >
          {{ t('monitoring.database.shared.primary') }}
        </NTag>
        <NTag
          type="success"
          size="small"
        >
          {{ t('monitoring.database.shared.available') }}
        </NTag>
        <span>--</span>
      </div>
      <div
        v-for="sec in secondaries"
        :key="sec.clusterId"
        class="region-row secondary-row"
      >
        <NSpace
          align="center"
          :size="6"
        >
          <div class="region-dot secondary-dot" />
          <span class="font-medium">{{ sec.pos.label }}</span>
        </NSpace>
        <NTag
          type="info"
          size="small"
          :bordered="false"
        >
          {{ t('monitoring.database.shared.secondary') }}
        </NTag>
        <NTag
          :type="sec.status === 'available' ? 'success' : 'warning'"
          size="small"
        >
          {{ sec.status }}
        </NTag>
        <NTooltip>
          <template #trigger>
            <span
              class="lag-value"
              :style="{ color: lagColor(sec.replicationLagMs) }"
            >
              {{ sec.replicationLagMs !== undefined ? sec.replicationLagMs + ' ms' : '--' }}
            </span>
          </template>
          {{ t('monitoring.database.awsRdsAurora.global.replicationLagTooltip', { region: sec.pos.label }) }}
        </NTooltip>
      </div>
    </div>
  </TfoCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/components/GlobalRegionMap.scss"></style>
