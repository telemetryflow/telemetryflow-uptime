<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NProgress } from "naive-ui";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { getOSInfo } from "@/utils/osIcons";
import { formatBytes } from "@/utils/format";
import { useAgentStore } from "@/store";
import type { AgentInfo } from "@/types/agent";

const agentStore = useAgentStore();
const { t } = useI18n();

const collapsed = ref(false);

const agents = computed(() => agentStore.filteredAgents);

// ─── Top 10 sorted lists ──────────────────────────────────────────────────────

const topCPU = computed(() =>
  [...agents.value]
    .sort((a, b) => (b.metrics?.cpu?.usage ?? 0) - (a.metrics?.cpu?.usage ?? 0))
    .slice(0, 10),
);

const topMemory = computed(() =>
  [...agents.value]
    .sort(
      (a, b) =>
        (b.metrics?.memory?.usedPercent ?? 0) -
        (a.metrics?.memory?.usedPercent ?? 0),
    )
    .slice(0, 10),
);

const topDisk = computed(() =>
  [...agents.value]
    .sort(
      (a, b) =>
        (b.metrics?.disk?.[0]?.usedPercent ?? 0) -
        (a.metrics?.disk?.[0]?.usedPercent ?? 0),
    )
    .slice(0, 10),
);

const topNetwork = computed(() =>
  [...agents.value]
    .sort((a, b) => {
      const netB =
        (b.metrics?.network?.[0]?.bytesRecv ?? 0) +
        (b.metrics?.network?.[0]?.bytesSent ?? 0);
      const netA =
        (a.metrics?.network?.[0]?.bytesRecv ?? 0) +
        (a.metrics?.network?.[0]?.bytesSent ?? 0);
      return netB - netA;
    })
    .slice(0, 10),
);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function barColor(percent: number): string {
  if (percent >= 90) return "#ef4444";
  if (percent >= 75) return "#f59e0b";
  return "#22c55e";
}

function networkTotal(ag: AgentInfo): number {
  return (
    (ag.metrics?.network?.[0]?.bytesRecv ?? 0) +
    (ag.metrics?.network?.[0]?.bytesSent ?? 0)
  );
}

function regionLabel(ag: AgentInfo): string {
  return ag.host?.region ?? ag.systemInfo.platform ?? "—";
}

function agentLabel(ag: AgentInfo): string {
  // Prefer registered name (ag.name) over systemInfo.hostname which may be a Docker container UUID
  return `${ag.name || ag.systemInfo?.hostname} (${ag.id.slice(0, 8)})`;
}
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.agent.topConsumers')"
    icon="carbon:chart-line-data"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-warning">
        <span class="badge-number">4</span> {{ t('monitoring.agent.lists') }}
      </span>
    </template>

    <div class="analytics-grid">
        <!-- Top CPU Usage -->
        <TfoCard :title="t('monitoring.agent.topCpuUsage')" icon="carbon:chip">
          <div class="top-list">
            <div
              v-for="(ag, idx) in topCPU"
              :key="ag.id"
              class="top-item"
            >
              <span class="top-rank">{{ idx + 1 }}</span>
              <div
                class="os-icon-box"
                :style="{
                  background: `${getOSInfo(ag.systemInfo.platform).color}18`,
                }"
              >
                <TfoIcon
                  :icon="getOSInfo(ag.systemInfo.platform).icon"
                  :color="getOSInfo(ag.systemInfo.platform).color"
                />
              </div>
              <div class="top-info">
                <span class="top-name">{{ agentLabel(ag) }}</span>
              </div>
              <span class="region-tag">{{ regionLabel(ag) }}</span>
              <div class="top-value">
                <NProgress
                  type="line"
                  :percentage="ag.metrics?.cpu?.usage ?? 0"
                  :color="barColor(ag.metrics?.cpu?.usage ?? 0)"
                  :rail-color="'rgba(128,128,128,0.2)'"
                  :show-indicator="false"
                  :height="4"
                  style="width: 60px"
                />
                <span class="value-text">{{ (ag.metrics?.cpu?.usage ?? 0).toFixed(1) }}%</span>
              </div>
            </div>
            <div
              v-if="!topCPU.length"
              class="empty-row"
            >
              {{ t('monitoring.agent.noAgentsAvailable') }}
            </div>
          </div>
        </TfoCard>

        <!-- Top Memory Usage -->
        <TfoCard :title="t('monitoring.agent.topMemoryUsage')" icon="ph:memory-fill">
          <div class="top-list">
            <div
              v-for="(ag, idx) in topMemory"
              :key="ag.id"
              class="top-item"
            >
              <span class="top-rank">{{ idx + 1 }}</span>
              <div
                class="os-icon-box"
                :style="{
                  background: `${getOSInfo(ag.systemInfo.platform).color}18`,
                }"
              >
                <TfoIcon
                  :icon="getOSInfo(ag.systemInfo.platform).icon"
                  :color="getOSInfo(ag.systemInfo.platform).color"
                />
              </div>
              <div class="top-info">
                <span class="top-name">{{ agentLabel(ag) }}</span>
              </div>
              <span class="region-tag">{{ regionLabel(ag) }}</span>
              <div class="top-value">
                <NProgress
                  type="line"
                  :percentage="ag.metrics?.memory?.usedPercent ?? 0"
                  :color="barColor(ag.metrics?.memory?.usedPercent ?? 0)"
                  :rail-color="'rgba(128,128,128,0.2)'"
                  :show-indicator="false"
                  :height="4"
                  style="width: 60px"
                />
                <span class="value-text">{{
                  (ag.metrics?.memory?.usedPercent ?? 0).toFixed(1)
                }}%</span>
              </div>
            </div>
            <div
              v-if="!topMemory.length"
              class="empty-row"
            >
              {{ t('monitoring.agent.noAgentsAvailable') }}
            </div>
          </div>
        </TfoCard>

        <!-- Top Disk Usage -->
        <TfoCard :title="t('monitoring.agent.topDiskUsage')" icon="carbon:data-volume">
          <div class="top-list">
            <div
              v-for="(ag, idx) in topDisk"
              :key="ag.id"
              class="top-item"
            >
              <span class="top-rank">{{ idx + 1 }}</span>
              <div
                class="os-icon-box"
                :style="{
                  background: `${getOSInfo(ag.systemInfo.platform).color}18`,
                }"
              >
                <TfoIcon
                  :icon="getOSInfo(ag.systemInfo.platform).icon"
                  :color="getOSInfo(ag.systemInfo.platform).color"
                />
              </div>
              <div class="top-info">
                <span class="top-name">{{ agentLabel(ag) }}</span>
              </div>
              <span class="region-tag">{{ regionLabel(ag) }}</span>
              <div class="top-value">
                <NProgress
                  type="line"
                  :percentage="ag.metrics?.disk?.[0]?.usedPercent ?? 0"
                  :color="barColor(ag.metrics?.disk?.[0]?.usedPercent ?? 0)"
                  :rail-color="'rgba(128,128,128,0.2)'"
                  :show-indicator="false"
                  :height="4"
                  style="width: 60px"
                />
                <span class="value-text">{{
                  (ag.metrics?.disk?.[0]?.usedPercent ?? 0).toFixed(1)
                }}%</span>
              </div>
            </div>
            <div
              v-if="!topDisk.length"
              class="empty-row"
            >
              {{ t('monitoring.agent.noAgentsAvailable') }}
            </div>
          </div>
        </TfoCard>

        <!-- Top Network Traffic -->
        <TfoCard :title="t('monitoring.agent.topNetworkTraffic')" icon="carbon:network-3">
          <div class="top-list">
            <div
              v-for="(ag, idx) in topNetwork"
              :key="ag.id"
              class="top-item"
            >
              <span class="top-rank">{{ idx + 1 }}</span>
              <div
                class="os-icon-box"
                :style="{
                  background: `${getOSInfo(ag.systemInfo.platform).color}18`,
                }"
              >
                <TfoIcon
                  :icon="getOSInfo(ag.systemInfo.platform).icon"
                  :color="getOSInfo(ag.systemInfo.platform).color"
                />
              </div>
              <div class="top-info">
                <span class="top-name">{{ agentLabel(ag) }}</span>
              </div>
              <span class="region-tag">{{ regionLabel(ag) }}</span>
              <div class="top-value">
                <span class="value-text">{{
                  formatBytes(networkTotal(ag))
                }}</span>
              </div>
            </div>
            <div
              v-if="!topNetwork.length"
              class="empty-row"
            >
              {{ t('monitoring.agent.noAgentsAvailable') }}
            </div>
          </div>
        </TfoCard>
      </div>
    </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/agent/agent-components/AgentTopConsumers.scss"></style>
