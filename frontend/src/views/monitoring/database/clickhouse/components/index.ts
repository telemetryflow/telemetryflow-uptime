/**
 * ClickHouse InstanceDetailView section components.
 * The orchestrator imports from here so the view file stays flat.
 * Existing section components (ThroughputSection, MemorySection, etc.)
 * are imported directly where needed and are intentionally not
 * re-exported here to avoid coupling the barrel to legacy paths.
 */
export { default as InstanceDetailHeader } from './InstanceDetailHeader.vue';
export { default as OverviewTab } from './OverviewTab.vue';
export { default as SubViewLinkTab } from './SubViewLinkTab.vue';
export { default as DictionariesTab } from './DictionariesTab.vue';
export { default as SubViewHeader } from './SubViewHeader.vue';
