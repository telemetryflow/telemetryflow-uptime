<script setup lang="ts">
// Async-loaded section of ServiceDetailPanel: tags, incoming/outgoing
// dependencies, and repository card.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTooltip } from "naive-ui";
import TagBadge from "@/components/common/TagBadge.vue";
import { TfoSectionLabel } from "@/platform";
import type { ServiceNode, ServiceDependency } from "@/api/service-map";
import { formatNumber, getHealthColor } from "./serviceDetailShared";

const props = defineProps<{
  service: ServiceNode;
  dependencies: ServiceDependency[];
}>();

const { t } = useI18n();

const incomingDeps = computed(() =>
  props.dependencies.filter(
    (d: ServiceDependency) => d.targetServiceId === props.service.id,
  ),
);

const outgoingDeps = computed(() =>
  props.dependencies.filter(
    (d: ServiceDependency) => d.sourceServiceId === props.service.id,
  ),
);
</script>

<template>
  <!-- Tags -->
  <div
    v-if="service.tags.length > 0"
    class="detail-section"
  >
    <TfoSectionLabel icon="carbon:tag-group" :label="t('monitoring.serviceMap.deps.tags')" />
    <div class="tags-container">
      <TagBadge
        v-for="tag in service.tags"
        :key="tag"
        :label="tag"
        :bold="true"
      />
    </div>
  </div>

  <!-- Dependencies -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:flow-connection" :label="t('monitoring.serviceMap.deps.title')" />
    <div class="dependencies-container">
      <!-- Incoming -->
      <div class="dep-group">
        <div class="dep-group-label">
          <TfoIcon
            icon="carbon:arrow-down-right"
            :size="14"
          />
          <span>{{ t('monitoring.serviceMap.deps.incoming', { n: incomingDeps.length }) }}</span>
        </div>
        <div
          v-if="incomingDeps.length === 0"
          class="dep-empty"
        >
          {{ t('monitoring.serviceMap.deps.noIncoming') }}
        </div>
        <div
          v-else
          class="dep-items"
        >
          <NTooltip
            v-for="dep in incomingDeps"
            :key="dep.id"
            trigger="hover"
          >
            <template #trigger>
              <div
                class="dep-badge"
                :style="{ borderLeftColor: getHealthColor(dep.isHealthy) }"
              >
                <span class="dep-name">{{ dep.sourceServiceId.replace('svc-', '') }}</span>
                <span class="dep-protocol">{{ dep.protocol }}</span>
                <span class="dep-latency">{{ dep.avgLatency }}ms</span>
              </div>
            </template>
            <div class="dep-tooltip">
              <div><strong>{{ dep.type }}</strong> {{ t('monitoring.serviceMap.deps.via') }} {{ dep.protocol }}</div>
              <div>{{ t('monitoring.serviceMap.deps.rate') }} {{ formatNumber(dep.requestRate) }} req/min</div>
              <div>{{ t('monitoring.serviceMap.deps.error') }} {{ dep.errorRate }}%</div>
              <div>{{ t('monitoring.serviceMap.deps.latency') }} {{ dep.avgLatency }}ms (p99: {{ dep.p99Latency }}ms)</div>
              <div
                v-if="dep.isCriticalPath"
                class="dep-critical"
              >
                {{ t('monitoring.serviceMap.deps.criticalPath') }}
              </div>
            </div>
          </NTooltip>
        </div>
      </div>

      <!-- Outgoing -->
      <div class="dep-group">
        <div class="dep-group-label">
          <TfoIcon
            icon="carbon:arrow-up-right"
            :size="14"
          />
          <span>{{ t('monitoring.serviceMap.deps.outgoing', { n: outgoingDeps.length }) }}</span>
        </div>
        <div
          v-if="outgoingDeps.length === 0"
          class="dep-empty"
        >
          {{ t('monitoring.serviceMap.deps.noOutgoing') }}
        </div>
        <div
          v-else
          class="dep-items"
        >
          <NTooltip
            v-for="dep in outgoingDeps"
            :key="dep.id"
            trigger="hover"
          >
            <template #trigger>
              <div
                class="dep-badge"
                :style="{ borderLeftColor: getHealthColor(dep.isHealthy) }"
              >
                <span class="dep-name">{{ dep.targetServiceId.replace('svc-', '') }}</span>
                <span class="dep-protocol">{{ dep.protocol }}</span>
                <span class="dep-latency">{{ dep.avgLatency }}ms</span>
              </div>
            </template>
            <div class="dep-tooltip">
              <div><strong>{{ dep.type }}</strong> {{ t('monitoring.serviceMap.deps.via') }} {{ dep.protocol }}</div>
              <div>{{ t('monitoring.serviceMap.deps.rate') }} {{ formatNumber(dep.requestRate) }} req/min</div>
              <div>{{ t('monitoring.serviceMap.deps.error') }} {{ dep.errorRate }}%</div>
              <div>{{ t('monitoring.serviceMap.deps.latency') }} {{ dep.avgLatency }}ms (p99: {{ dep.p99Latency }}ms)</div>
              <div
                v-if="dep.isCriticalPath"
                class="dep-critical"
              >
                {{ t('monitoring.serviceMap.deps.criticalPath') }}
              </div>
            </div>
          </NTooltip>
        </div>
      </div>
    </div>
  </div>

  <!-- Repository -->
  <div
    v-if="service.repository"
    class="detail-section"
  >
    <TfoSectionLabel icon="carbon:logo-github" :label="t('monitoring.serviceMap.deps.repository')" />
    <div class="repo-card">
      <TfoIcon
        icon="carbon:logo-github"
        class="repo-icon"
      />
      <code>{{ service.repository }}</code>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/ServiceDetailPanel.scss"></style>
