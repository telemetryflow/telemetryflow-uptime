<script setup lang="ts">
// RegionGroupSection — cartesian box grid showing the density of hosts per
// region. Each box displays the region name (or initials), host count, and a
// health ratio bar. Clicking a box filters the hex map + datatable to that
// region; clicking again (or the badge) clears the filter.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionCard, TfoBadge } from "@/platform";

// Minimal host shape — only a `status` string is needed for the density grid +
// health ratio, so this section is reusable across Infra VMs (status "running")
// and Agents (status "online"/"healthy") without coupling to one entity type.
interface RegionHost {
  status: string;
}

interface RegionGroup {
  region: string;
  hosts: RegionHost[];
}

const props = withDefaults(
  defineProps<{
    groups: RegionGroup[];
    selected: string | null;
    /** Status values counted as "healthy" for the per-region ratio bar. */
    healthyStatuses?: string[];
  }>(),
  { healthyStatuses: () => ["running"] },
);

const emit = defineEmits<{
  select: [region: string];
  clear: [];
}>();

const { t } = useI18n();

// 2–3 letter uppercase initials derived from the region code, e.g.
// "us-east-1" → "UE1", "ap-southeast-3" → "AS3".
function initials(region: string): string {
  return (
    region
      .split(/[-_\s]/)
      .filter(Boolean)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 3) || "?"
  );
}

// Health ratio → bar fill percentage + color. Running hosts are "healthy".
function healthRatio(hosts: RegionHost[]): {
  pct: number;
  color: string;
} {
  const total = hosts.length || 1;
  const healthy = hosts.filter((h) => props.healthyStatuses.includes(h.status)).length;
  const pct = Math.round((healthy / total) * 100);
  const color = pct >= 80 ? "#22c55e" : pct >= 50 ? "#f59e0b" : "#ef4444";
  return { pct, color };
}

// Box size grows with host count so dense regions visually stand out.
// Min 90px, max 180px, scaled logarithmically to avoid one region dominating.
function boxSize(count: number): number {
  const max = Math.max(...props.groups.map((g) => g.hosts.length), 1);
  const min = 90;
  const maxPx = 180;
  const ratio = Math.log(count + 1) / Math.log(max + 1);
  return Math.round(min + (maxPx - min) * ratio);
}

const totalHosts = computed(() =>
  props.groups.reduce((sum, g) => sum + g.hosts.length, 0),
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.hostMap.regionsTitle')"
    icon="carbon:location"
  >
    <template #actions>
      <TfoBadge
        v-if="selected"
        variant="info"
        style="cursor: pointer"
        @click="emit('clear')"
      >
        {{ selected }} ✕
      </TfoBadge>
      <TfoBadge v-else variant="default">
        {{ groups.length }} {{ t('monitoring.infra.hostMap.regionsCount') }}
        · {{ totalHosts }} {{ t('monitoring.infra.hostMap.totalHosts') }}
      </TfoBadge>
    </template>

    <div class="region-grid">
      <div
        v-for="g in groups"
        :key="g.region"
        class="region-box"
        :class="{ 'region-box--active': selected === g.region }"
        :style="{
          minWidth: `${boxSize(g.hosts.length)}px`,
          '--health-color': healthRatio(g.hosts).color,
          '--health-pct': `${healthRatio(g.hosts).pct}%`,
        }"
        @click="emit('select', g.region)"
      >
        <span class="region-box__initials">{{ initials(g.region) }}</span>
        <span class="region-box__name">{{ g.region }}</span>
        <span class="region-box__count">{{ g.hosts.length }}</span>
        <span class="region-box__bar" />
      </div>
    </div>
  </TfoSectionCard>
</template>
