<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { NTooltip, NSelect } from "naive-ui";
import type { DatabaseInstance } from "@/types/db-monitoring-inventory";

const props = defineProps<{
  instances: DatabaseInstance[];
  groupBy: "type" | "provider" | "environment" | "none";
}>();

const emit = defineEmits<{
  clickInstance: [id: string];
  "update:groupBy": [value: typeof props.groupBy];
}>();

const statusColors: Record<string, string> = {
  online: "#18a058",
  offline: "#d03050",
  degraded: "#f0a020",
  unknown: "#606060",
  maintenance: "#2080f0",
};

const groupOptions = [
  { label: "By Type", value: "type" },
  { label: "By Provider", value: "provider" },
  { label: "By Environment", value: "environment" },
  { label: "Ungrouped", value: "none" },
];

const groupedInstances = computed(() => {
  if (props.groupBy === "none") return { all: props.instances };
  const groups: Record<string, DatabaseInstance[]> = {};
  for (const inst of props.instances) {
    const key = (inst as any)[props.groupBy] ?? "unknown";
    if (!groups[key]) groups[key] = [];
    groups[key].push(inst);
  }
  return groups;
});
</script>

<template>
  <div class="space-y-4">
    <div style="display:flex;justify-content:flex-end">
      <NSelect
        :value="groupBy"
        :options="groupOptions"
        style="width: 160px"
        @update:value="(v: string) => emit('update:groupBy', v as any)"
      />
    </div>

    <div
      v-for="(instances, group) in groupedInstances"
      :key="group"
    >
      <div class="text-sm font-semibold text-gray-400 uppercase mb-3">
        {{ group }}
      </div>
      <div class="flex flex-wrap gap-2">
        <NTooltip
          v-for="inst in instances"
          :key="inst.id"
        >
          <template #trigger>
            <div
              class="w-20 h-16 rounded flex flex-col items-center justify-center cursor-pointer text-white text-xs font-medium p-1 overflow-hidden transition-transform hover:scale-105"
              :style="{ backgroundColor: statusColors[inst.status] }"
              @click="emit('clickInstance', inst.id)"
            >
              <Icon
                icon="carbon:data-base"
                width="18"
                class="mb-1"
              />
              <span class="truncate w-full text-center">{{ inst.name }}</span>
            </div>
          </template>
          <div>
            <div class="font-semibold">
              {{ inst.displayName || inst.name }}
            </div>
            <div>{{ inst.type }} &middot; {{ inst.status }}</div>
            <div>{{ inst.host }}:{{ inst.port }}</div>
          </div>
        </NTooltip>
      </div>
    </div>
  </div>
</template>
