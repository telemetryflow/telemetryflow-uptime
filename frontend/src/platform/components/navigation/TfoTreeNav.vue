<script setup lang="ts">
// TfoTreeNav — a collapsible status-aware navigation tree. Each node carries a
// status dot (up/degraded/down/unknown), an optional icon, a label, an optional
// count badge, and children. Branch nodes toggle open/closed; leaf nodes emit a
// select event. Used by the NIC probe-tree sidebar (Probe → Group → Device).
import { ref } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

export type TreeNavStatus = "up" | "degraded" | "down" | "unknown";

export interface TreeNavNode {
  id: string;
  label: string;
  icon?: string;
  status?: TreeNavStatus;
  /** Right-aligned count badge (e.g. device / sensor count). */
  count?: number;
  /** Secondary caption (e.g. ip address). */
  caption?: string;
  children?: TreeNavNode[];
}

interface Props {
  nodes: TreeNavNode[];
  loading?: boolean;
  emptyText?: string;
  /** IDs expanded by default. */
  defaultExpanded?: string[];
}
const props = withDefaults(defineProps<Props>(), {
  loading: false,
  emptyText: "No nodes",
  defaultExpanded: () => [],
});

const emit = defineEmits<{ select: [node: TreeNavNode] }>();

const STATUS_COLOR: Record<TreeNavStatus, string> = {
  up: "#22c55e",
  degraded: "#f59e0b",
  down: "#ef4444",
  unknown: "#94a3b8",
};

const expanded = ref<Set<string>>(new Set(props.defaultExpanded));

function isExpanded(id: string): boolean {
  return expanded.value.has(id);
}
function toggle(id: string) {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}
function onNodeClick(node: TreeNavNode) {
  if (node.children && node.children.length > 0) toggle(node.id);
  else emit("select", node);
}
function statusColor(status?: TreeNavStatus): string {
  return STATUS_COLOR[status ?? "unknown"];
}
</script>

<template>
  <div class="tfo-tree-nav">
    <div
      v-if="loading"
      class="tree-nav-empty"
    >
      {{ emptyText }}
    </div>
    <div
      v-else-if="nodes.length === 0"
      class="tree-nav-empty"
    >
      {{ emptyText }}
    </div>

    <ul
      v-else
      class="tree-nav-list"
    >
      <template
        v-for="node in nodes"
        :key="node.id"
      >
        <li class="tree-nav-branch tree-nav-level-0">
          <button
            type="button"
            class="tree-nav-row"
            @click="onNodeClick(node)"
          >
            <TfoIcon
              v-if="node.children && node.children.length"
              class="tree-nav-chevron"
              :icon="isExpanded(node.id) ? 'carbon:chevron-down' : 'carbon:chevron-right'"
              :size="14"
            />
            <span
              class="tree-nav-dot"
              :style="{ background: statusColor(node.status) }"
            />
            <TfoIcon
              v-if="node.icon"
              :icon="node.icon"
              :size="15"
              class="tree-nav-icon"
            />
            <span class="tree-nav-label">{{ node.label }}</span>
            <span
              v-if="node.count != null"
              class="tree-nav-count"
            >{{ node.count }}</span>
          </button>

          <ul
            v-if="node.children && node.children.length && isExpanded(node.id)"
            class="tree-nav-list"
          >
            <template
              v-for="child in node.children"
              :key="child.id"
            >
              <li class="tree-nav-branch tree-nav-level-1">
                <button
                  type="button"
                  class="tree-nav-row"
                  @click="onNodeClick(child)"
                >
                  <TfoIcon
                    v-if="child.children && child.children.length"
                    class="tree-nav-chevron"
                    :icon="isExpanded(child.id) ? 'carbon:chevron-down' : 'carbon:chevron-right'"
                    :size="14"
                  />
                  <span
                    class="tree-nav-dot"
                    :style="{ background: statusColor(child.status) }"
                  />
                  <TfoIcon
                    v-if="child.icon"
                    :icon="child.icon"
                    :size="15"
                    class="tree-nav-icon"
                  />
                  <span class="tree-nav-label">{{ child.label }}</span>
                  <span
                    v-if="child.count != null"
                    class="tree-nav-count"
                  >{{ child.count }}</span>
                </button>

                <ul
                  v-if="child.children && child.children.length && isExpanded(child.id)"
                  class="tree-nav-list"
                >
                  <li
                    v-for="leaf in child.children"
                    :key="leaf.id"
                    class="tree-nav-leaf tree-nav-level-2"
                  >
                    <button
                      type="button"
                      class="tree-nav-row"
                      @click="onNodeClick(leaf)"
                    >
                      <span
                        class="tree-nav-dot"
                        :style="{ background: statusColor(leaf.status) }"
                      />
                      <TfoIcon
                        v-if="leaf.icon"
                        :icon="leaf.icon"
                        :size="14"
                        class="tree-nav-icon"
                      />
                      <span class="tree-nav-label">{{ leaf.label }}</span>
                      <span
                        v-if="leaf.caption"
                        class="tree-nav-caption"
                      >{{ leaf.caption }}</span>
                      <span
                        v-if="leaf.count != null"
                        class="tree-nav-count"
                      >{{ leaf.count }}</span>
                    </button>
                  </li>
                </ul>
              </li>
            </template>
          </ul>
        </li>
      </template>
    </ul>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-tree-nav.scss"></style>
