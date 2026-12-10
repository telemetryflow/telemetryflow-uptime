<script setup lang="ts">
// TfoFacetSidebar — GLOBAL facet/filter sidebar. Design mirrors the Logs
// Patterns facet rail: uppercase group headers with a teal count pill + a
// right-aligned expand chevron, and value rows of `[checkbox] label … count`.
// Fully controlled by the parent via props + events, so it works for any facet
// source (metric labels, log fields, trace attributes, …). Per-value `count` is
// optional — when absent (e.g. a source with no per-value counts) the count
// column is simply omitted. Sticky ("flies" with the scroll).
//
//   <TfoFacetSidebar
//     :facets="facets" :selected-facets="selected" :collapsed="collapsed"
//     :expanded-facets="expanded" :search-query="q"
//     @toggle-facet="onToggle" @toggle-expanded="onExpand" @clear-all="onClear" />
//
// All styling lives in the external stylesheet — no scoped styles here.
import { computed } from "vue";
import { NButton, NCheckbox, NInput, NScrollbar, NTag } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

export interface TfoFacetValue {
  value: string | number;
  /** Optional occurrence count shown right-aligned. Omit when unavailable. */
  count?: number;
}

export interface TfoFacetGroup {
  /** Display name (also the identity used in events). */
  name: string;
  /** Optional underlying label/field key (e.g. the metric label). Not used by
   *  the component itself — consumers may carry it for query matchers. */
  key?: string;
  /** Leading icon (bare name resolves as carbon). */
  icon: string;
  /** Distinct values for this facet. */
  values: TfoFacetValue[];
  /** Optional wildcard-prefix category (e.g. "DB", "HTTP"). When ANY facet sets
   *  it, the sidebar clusters facets under category headers; otherwise flat. */
  category?: string;
}

interface Props {
  facets: TfoFacetGroup[];
  /** Selected values keyed by lowercased facet name. */
  selectedFacets: Record<string, string[]>;
  collapsed: boolean;
  /** Expanded groups, keyed by lowercased facet name. */
  expandedFacets: Set<string>;
  searchQuery: string;
  title?: string;
  icon?: string;
  searchPlaceholder?: string;
  emptyText?: string;
}
const props = withDefaults(defineProps<Props>(), {
  title: "Facets",
  icon: "filter",
  searchPlaceholder: "Filter facets...",
  emptyText: "No matching facets",
});

const emit = defineEmits<{
  "update:collapsed": [value: boolean];
  "update:search-query": [value: string];
  "toggle-facet": [facetName: string, value: string];
  "toggle-expanded": [facetName: string];
  "clear-all": [];
}>();

function isSelected(name: string, value: string): boolean {
  return (props.selectedFacets[name.toLowerCase()] || []).includes(value);
}

function isExpanded(name: string): boolean {
  return props.expandedFacets.has(name.toLowerCase());
}

function formatCount(count: number): string {
  return count.toLocaleString();
}

const hasSelected = computed(() =>
  Object.values(props.selectedFacets).some((a) => a.length > 0),
);

// Cluster facets under wildcard-prefix category headers when any facet carries
// a `category`; otherwise a single unlabeled section (flat — the default).
const sections = computed<{ category: string | null; facets: TfoFacetGroup[] }[]>(() => {
  if (!props.facets.some((f) => f.category)) {
    return [{ category: null, facets: props.facets }];
  }
  const map = new Map<string, TfoFacetGroup[]>();
  for (const f of props.facets) {
    const c = f.category || "OTHER";
    if (!map.has(c)) map.set(c, []);
    map.get(c)!.push(f);
  }
  return [...map.entries()].map(([category, facets]) => ({ category, facets }));
});
</script>

<template>
  <div class="tfo-facet-sidebar" :class="{ 'is-collapsed': collapsed }">
    <div class="tfo-facet-sidebar__header">
      <div class="tfo-facet-sidebar__title">
        <TfoIcon :icon="icon" class="title-icon" />
        <span>{{ title }}</span>
      </div>
      <NButton quaternary size="tiny" @click="emit('update:collapsed', !collapsed)">
        <template #icon>
          <TfoIcon :icon="collapsed ? 'chevron-right' : 'chevron-left'" />
        </template>
      </NButton>
    </div>

    <template v-if="!collapsed">
      <div class="tfo-facet-sidebar__search">
        <NInput
          :value="searchQuery"
          :placeholder="searchPlaceholder"
          size="small"
          clearable
          @update:value="emit('update:search-query', $event)"
        >
          <template #prefix><TfoIcon icon="search" /></template>
        </NInput>
      </div>

      <div v-if="hasSelected" class="tfo-facet-sidebar__clear">
        <NButton size="tiny" type="warning" ghost @click="emit('clear-all')">
          <template #icon><TfoIcon icon="close" /></template>
          Clear All Filters
        </NButton>
      </div>

      <NScrollbar class="tfo-facet-sidebar__scroll">
        <template v-for="section in sections" :key="section.category ?? '_flat'">
          <div v-if="section.category" class="tfo-facet-category">
            {{ section.category }}<span class="tfo-facet-category__glob">*</span>
          </div>
          <div
            v-for="facet in section.facets"
            :key="facet.name"
            class="tfo-facet-group"
          >
            <div class="tfo-facet-group__head" @click="emit('toggle-expanded', facet.name)">
              <TfoIcon :icon="facet.icon" class="tfo-facet-group__icon" />
              <span class="tfo-facet-group__name" :title="facet.name">{{ facet.name }}</span>
              <NTag size="tiny" round class="tfo-facet-group__count">
                {{ facet.values.length }}
              </NTag>
              <TfoIcon
                :icon="isExpanded(facet.name) ? 'chevron-down' : 'chevron-right'"
                class="tfo-facet-group__chevron"
              />
            </div>

            <div v-if="isExpanded(facet.name)" class="tfo-facet-group__values">
              <div
                v-for="item in facet.values"
                :key="item.value"
                class="tfo-facet-value"
                :class="{ 'is-selected': isSelected(facet.name, String(item.value)) }"
                @click="emit('toggle-facet', facet.name, String(item.value))"
              >
                <NCheckbox
                  :checked="isSelected(facet.name, String(item.value))"
                  size="small"
                />
                <span class="tfo-facet-value__label" :title="String(item.value)">
                  {{ item.value }}
                </span>
                <span v-if="item.count != null" class="tfo-facet-value__count">
                  {{ formatCount(item.count) }}
                </span>
              </div>
            </div>
          </div>
        </template>

        <div v-if="!facets.length" class="tfo-facet-sidebar__empty">
          <TfoIcon icon="filter" class="empty-icon" />
          <p>{{ emptyText }}</p>
        </div>
      </NScrollbar>
    </template>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-facet-sidebar.scss"></style>
