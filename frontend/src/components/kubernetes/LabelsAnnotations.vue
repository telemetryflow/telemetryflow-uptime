<script setup lang="ts">
import { computed } from "vue";
import { NCollapse, NCollapseItem } from "naive-ui";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";

const props = defineProps<{
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
}>();

const labelEntries = computed(() => Object.entries(props.labels ?? {}));
const annotationEntries = computed(() => Object.entries(props.annotations ?? {}));
</script>

<template>
  <n-collapse>
    <n-collapse-item
      title="Labels"
      name="labels"
    >
      <template #header-extra>
        <TfoBadge
          variant="info"
          size="small"
        >
          {{ labelEntries.length }}
        </TfoBadge>
      </template>
      <div
        v-if="labelEntries.length === 0"
        style="padding:32px;text-align:center;color:var(--text-muted)"
      >
        No labels
      </div>
      <div
        v-else
        style="display:flex;flex-direction:column;gap:4px"
      >
        <div
          v-for="[key, val] in labelEntries"
          :key="key"
          style="display:flex;gap:8px;font-size:0.8125rem;line-height:1.5"
        >
          <span style="color:var(--text-muted);font-family:monospace;min-width:180px;word-break:break-all">{{ key }}</span>
          <span style="color:var(--text-primary);word-break:break-all">{{ val }}</span>
        </div>
      </div>
    </n-collapse-item>
    <n-collapse-item
      title="Annotations"
      name="annotations"
    >
      <template #header-extra>
        <TfoBadge
          variant="info"
          size="small"
        >
          {{ annotationEntries.length }}
        </TfoBadge>
      </template>
      <div
        v-if="annotationEntries.length === 0"
        style="padding:32px;text-align:center;color:var(--text-muted)"
      >
        No annotations
      </div>
      <div
        v-else
        style="display:flex;flex-direction:column;gap:4px"
      >
        <div
          v-for="[key, val] in annotationEntries"
          :key="key"
          style="display:flex;gap:8px;font-size:0.8125rem;line-height:1.5"
        >
          <span style="color:var(--text-muted);font-family:monospace;min-width:180px;word-break:break-all">{{ key }}</span>
          <span style="color:var(--text-primary);word-break:break-all">{{ val }}</span>
        </div>
      </div>
    </n-collapse-item>
  </n-collapse>
</template>
