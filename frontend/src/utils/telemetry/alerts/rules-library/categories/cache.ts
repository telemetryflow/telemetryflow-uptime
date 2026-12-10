/**
 * Cache Alert Rules
 * Valkey, Memcached
 *
 * Mirrors the backend rules-library engines of the same names.
 */

import type { AlertRuleTemplate, AlertRuleCategory } from "../types";
import { RuleCategory, DefaultDurations, DefaultIntervals } from "../types";

export const ValkeyCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.VALKEY,
    name: "Valkey",
    description:
      "Monitor Valkey key-value store availability, memory, clients, replication",
    icon: "simple-icons:valkey",
    exporter: "valkey_exporter",
    documentationUrl: "https://valkey.io/topics/monitoring/",
    ruleCount: 9,
  },
  groups: [
    { id: "availability", name: "Availability", description: "Availability alerts", rules: [] },
    { id: "memory", name: "Memory", description: "Memory alerts", rules: [] },
    { id: "clients", name: "Clients", description: "Client alerts", rules: [] },
    { id: "replication", name: "Replication", description: "Replication alerts", rules: [] },
  ],
};

export const MemcacheCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.MEMCACHE,
    name: "Memcached",
    description:
      "Monitor Memcached availability, cache efficiency, and memory",
    icon: "simple-icons:memcached",
    exporter: "memcached_exporter",
    documentationUrl: "https://github.com/prometheus/memcached_exporter",
    ruleCount: 8,
  },
  groups: [
    { id: "availability", name: "Availability", description: "Availability alerts", rules: [] },
    { id: "cache", name: "Cache Efficiency", description: "Cache efficiency alerts", rules: [] },
    { id: "memory", name: "Memory", description: "Memory alerts", rules: [] },
  ],
};

const N = DefaultIntervals.NORMAL;
const D = DefaultDurations;

export const CacheRules: AlertRuleTemplate[] = [
  // ==================== Valkey ====================
  {
    id: "valkey-down",
    name: "Valkey Down",
    description: "Valkey instance is unreachable or not responding",
    category: RuleCategory.VALKEY,
    subcategory: "availability",
    severity: "critical",
    conditions: [{ metric: "valkey_up", aggregation: "last", operator: "eq", threshold: 0, duration: D.SHORT }],
    evaluationInterval: N, forDuration: D.SHORT,
    labels: { component: "valkey" }, annotations: { summary: "Valkey down" },
    promql: "valkey_up == 0", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-rdb-last-save-failed",
    name: "Valkey RDB Last Save Failed",
    description: "Valkey last RDB snapshot save failed",
    category: RuleCategory.VALKEY,
    subcategory: "availability",
    severity: "warning",
    conditions: [{ metric: "valkey_rdb_last_bgsave_status", aggregation: "last", operator: "eq", threshold: 0, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "valkey" }, annotations: { summary: "Valkey RDB save failed" },
    promql: "valkey_rdb_last_bgsave_status == 0", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-rejected-connections",
    name: "Valkey Rejected Connections",
    description: "Valkey is rejecting new connections (maxclients reached)",
    category: RuleCategory.VALKEY,
    subcategory: "availability",
    severity: "warning",
    conditions: [{ metric: "valkey_rejected_connections_total", aggregation: "rate", operator: "gt", threshold: 0, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "valkey" }, annotations: { summary: "Valkey rejecting connections" },
    promql: "rate(valkey_rejected_connections_total[5m]) > 0", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-memory-high",
    name: "Valkey Memory Usage High",
    description: "Valkey memory usage is approaching maxmemory",
    category: RuleCategory.VALKEY,
    subcategory: "memory",
    severity: "warning",
    conditions: [{ metric: "valkey_memory_used_ratio", aggregation: "avg", operator: "gt", threshold: 80, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "valkey" }, annotations: { summary: "Valkey memory usage high" },
    promql: "valkey_memory_used_ratio > 80", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-memory-critical",
    name: "Valkey Memory Usage Critical",
    description: "Valkey memory usage is critically close to maxmemory",
    category: RuleCategory.VALKEY,
    subcategory: "memory",
    severity: "critical",
    conditions: [{ metric: "valkey_memory_used_ratio", aggregation: "avg", operator: "gt", threshold: 95, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "valkey" }, annotations: { summary: "Valkey memory usage critical" },
    promql: "valkey_memory_used_ratio > 95", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-high-evictions",
    name: "Valkey High Eviction Rate",
    description: "Valkey is evicting keys at a high rate due to memory pressure",
    category: RuleCategory.VALKEY,
    subcategory: "memory",
    severity: "warning",
    conditions: [{ metric: "valkey_evicted_keys_total", aggregation: "rate", operator: "gt", threshold: 10, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "valkey" }, annotations: { summary: "Valkey high eviction rate" },
    promql: "rate(valkey_evicted_keys_total[5m]) > 10", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-low-hit-ratio",
    name: "Valkey Low Keyspace Hit Ratio",
    description: "Valkey keyspace hit ratio is low, indicating poor cache efficiency",
    category: RuleCategory.VALKEY,
    subcategory: "memory",
    severity: "warning",
    conditions: [{ metric: "valkey_keyspace_hit_ratio", aggregation: "avg", operator: "lt", threshold: 50, duration: D.LONG }],
    evaluationInterval: N, forDuration: D.LONG,
    labels: { component: "valkey" }, annotations: { summary: "Valkey low keyspace hit ratio" },
    promql: "valkey_keyspace_hit_ratio < 50", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-connected-clients-high",
    name: "Valkey Connected Clients High",
    description: "Valkey has a high number of connected clients",
    category: RuleCategory.VALKEY,
    subcategory: "clients",
    severity: "warning",
    conditions: [{ metric: "valkey_connected_clients", aggregation: "avg", operator: "gt", threshold: 5000, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "valkey" }, annotations: { summary: "Valkey connected clients high" },
    promql: "valkey_connected_clients > 5000", enabled: true, source: { name: "valkey_exporter" },
  },
  {
    id: "valkey-replication-link-down",
    name: "Valkey Replication Link Down",
    description: "Valkey replica lost its link with the master",
    category: RuleCategory.VALKEY,
    subcategory: "replication",
    severity: "critical",
    conditions: [{ metric: "valkey_master_link_up", aggregation: "last", operator: "eq", threshold: 0, duration: D.SHORT }],
    evaluationInterval: N, forDuration: D.SHORT,
    labels: { component: "valkey" }, annotations: { summary: "Valkey replication link down" },
    promql: "valkey_master_link_up == 0", enabled: true, source: { name: "valkey_exporter" },
  },

  // ==================== Memcached ====================
  {
    id: "memcache-down",
    name: "Memcached Down",
    description: "Memcached instance is unreachable or not responding",
    category: RuleCategory.MEMCACHE,
    subcategory: "availability",
    severity: "critical",
    conditions: [{ metric: "memcached_up", aggregation: "last", operator: "eq", threshold: 0, duration: D.SHORT }],
    evaluationInterval: N, forDuration: D.SHORT,
    labels: { component: "memcache" }, annotations: { summary: "Memcached down" },
    promql: "memcached_up == 0", enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-connections-high",
    name: "Memcached Connections High",
    description: "Memcached current connections are approaching max connections",
    category: RuleCategory.MEMCACHE,
    subcategory: "availability",
    severity: "warning",
    conditions: [{ metric: "memcached_connections_ratio", aggregation: "avg", operator: "gt", threshold: 85, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "memcache" }, annotations: { summary: "Memcached connections high" },
    promql: "memcached_current_connections / memcached_max_connections * 100 > 85", enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-connection-yields-high",
    name: "Memcached High Connection Yields",
    description: "Memcached is yielding connections at a high rate under load",
    category: RuleCategory.MEMCACHE,
    subcategory: "availability",
    severity: "warning",
    conditions: [{ metric: "memcached_connection_yields_total", aggregation: "rate", operator: "gt", threshold: 10, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "memcache" }, annotations: { summary: "Memcached high connection yields" },
    promql: "rate(memcached_connection_yields_total[5m]) > 10", enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-low-hit-ratio",
    name: "Memcached Low Hit Ratio",
    description: "Memcached GET hit ratio is low, indicating poor cache efficiency",
    category: RuleCategory.MEMCACHE,
    subcategory: "cache",
    severity: "warning",
    conditions: [{ metric: "memcached_get_hit_ratio", aggregation: "avg", operator: "lt", threshold: 50, duration: D.LONG }],
    evaluationInterval: N, forDuration: D.LONG,
    labels: { component: "memcache" }, annotations: { summary: "Memcached low hit ratio" },
    promql: "memcached_get_hit_ratio < 50", enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-high-evictions",
    name: "Memcached High Eviction Rate",
    description: "Memcached is evicting items at a high rate due to memory pressure",
    category: RuleCategory.MEMCACHE,
    subcategory: "cache",
    severity: "warning",
    conditions: [{ metric: "memcached_items_evicted_total", aggregation: "rate", operator: "gt", threshold: 10, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "memcache" }, annotations: { summary: "Memcached high eviction rate" },
    promql: "rate(memcached_items_evicted_total[5m]) > 10", enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-get-spike",
    name: "Memcached GET Command Spike",
    description: "Memcached GET command rate has spiked unusually high",
    category: RuleCategory.MEMCACHE,
    subcategory: "cache",
    severity: "info",
    conditions: [{ metric: "memcached_commands_total", aggregation: "rate", operator: "gt", threshold: 50000, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "memcache" }, annotations: { summary: "Memcached GET command spike" },
    promql: 'rate(memcached_commands_total{command="get"}[5m]) > 50000', enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-memory-high",
    name: "Memcached Memory Usage High",
    description: "Memcached memory usage is approaching the configured limit",
    category: RuleCategory.MEMCACHE,
    subcategory: "memory",
    severity: "warning",
    conditions: [{ metric: "memcached_memory_used_ratio", aggregation: "avg", operator: "gt", threshold: 90, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "memcache" }, annotations: { summary: "Memcached memory usage high" },
    promql: "memcached_current_bytes / memcached_limit_bytes * 100 > 90", enabled: true, source: { name: "memcached_exporter" },
  },
  {
    id: "memcache-high-expired-items",
    name: "Memcached High Expired Items Rate",
    description: "Memcached is expiring items at a high rate",
    category: RuleCategory.MEMCACHE,
    subcategory: "memory",
    severity: "info",
    conditions: [{ metric: "memcached_items_expired_total", aggregation: "rate", operator: "gt", threshold: 100, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "memcache" }, annotations: { summary: "Memcached high expired items rate" },
    promql: "rate(memcached_items_expired_total[5m]) > 100", enabled: true, source: { name: "memcached_exporter" },
  },
];

export const CacheCategories: AlertRuleCategory[] = [
  ValkeyCategory,
  MemcacheCategory,
];

// Populate category groups with their rules
CacheCategories.forEach((cat) => {
  const categoryRules = CacheRules.filter(
    (r) => r.category === cat.metadata.id,
  );
  cat.groups.forEach((group) => {
    group.rules = categoryRules.filter((rule) => rule.subcategory === group.id);
  });
});
