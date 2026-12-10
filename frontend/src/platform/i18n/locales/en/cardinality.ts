// =============================================================================
// i18n Locale — EN — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  "cardinality.title": "Cardinality Explorer",
  "cardinality.subtitle":
    "Per-column cardinality, filter usage, and tier recommendations across every collector capability.",

  // Filters
  "cardinality.filter.title": "Filters",
  "cardinality.filter.searchPlaceholder": "Search table or column…",
  "cardinality.filter.allCapabilities": "All capabilities",
  "cardinality.filter.allSignals": "All signals",
  "cardinality.filter.allTiers": "All tiers",

  // Tiers
  "cardinality.tier.t1": "Key",
  "cardinality.tier.t2": "Skip-Index",
  "cardinality.tier.t3": "Derived",
  "cardinality.tier.t4": "Payload",
  "cardinality.tier.t5": "Sampled",

  // Charts
  "cardinality.charts.groupTitle": "Cardinality Overview",
  "cardinality.charts.tierTitle": "Columns by Tier",
  "cardinality.charts.tierSubtitle": "Distribution across T1–T5",
  "cardinality.charts.tierDescription":
    "How profiled columns are spread across the five cardinality tiers.",
  "cardinality.charts.capabilityTitle": "Columns by Capability",
  "cardinality.charts.capabilitySubtitle": "Per collector capability",
  "cardinality.charts.capabilityDescription":
    "Profiled columns grouped by the TFO-Agent collector capability that feeds the table.",

  // Profiles table
  "cardinality.table.title": "Column Profiles",
  "cardinality.table.subtitle": "Per-column cardinality profiles",
  "cardinality.table.countLabel": "columns",
  "cardinality.table.searchPlaceholder": "Search columns…",
  "cardinality.table.viewDetail": "View detail",
  "cardinality.table.column": "Column",
  "cardinality.table.columnSub": "Attribute name",
  "cardinality.table.tableName": "Table",
  "cardinality.table.tableNameSub": "Signal table",
  "cardinality.table.capability": "Capability",
  "cardinality.table.capabilitySub": "Collector",
  "cardinality.table.tier": "Tier",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "Cardinality",
  "cardinality.table.cardinalitySub": "Unique estimate",
  "cardinality.table.growth": "7d Growth",
  "cardinality.table.growthSub": "Change over 7 days",
  "cardinality.table.filterUsage": "Filter Usage",
  "cardinality.table.filterUsageSub": "Query count",
  "cardinality.table.lastProfiled": "Last Profiled",
  "cardinality.table.lastProfiledSub": "Latest sample",

  // Usage table
  "cardinality.usage.title": "Filter Usage",
  "cardinality.usage.subtitle": "Column statistics mined from query logs",
  "cardinality.usage.countLabel": "columns",
  "cardinality.usage.searchPlaceholder": "Search columns…",
  "cardinality.usage.filterQueries": "Filter Queries",
  "cardinality.usage.filterQueriesSub": "Times filtered",
  "cardinality.usage.selectivity": "Avg Selectivity",
  "cardinality.usage.selectivitySub": "Result / scanned",
  "cardinality.usage.p95ScanRows": "P95 Scan Rows",
  "cardinality.usage.p95ScanRowsSub": "95th percentile",
  "cardinality.usage.interval": "Interval",
  "cardinality.usage.intervalSub": "Latest window",

  // Recommendations table
  "cardinality.rec.title": "Tier Recommendations",
  "cardinality.rec.subtitle": "Policy recommendations with cost estimate — approve to record an audited decision (nothing auto-applied)",
  "cardinality.rec.countLabel": "recommendations",
  "cardinality.rec.searchPlaceholder": "Search columns…",
  "cardinality.rec.current": "Current",
  "cardinality.rec.currentSub": "Present tier",
  "cardinality.rec.recommended": "Recommended",
  "cardinality.rec.recommendedSub": "Suggested tier",
  "cardinality.rec.priority": "Priority",
  "cardinality.rec.prioritySub": "Impact",
  "cardinality.rec.reason": "Reason",
  "cardinality.rec.reasonSub": "Rationale",

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  "cardinality.rec.actionTitle": "Action",
  "cardinality.rec.approve": "Approve",
  "cardinality.rec.reject": "Reject",
  "cardinality.rec.cost": "Cost Estimate",
  "cardinality.rec.costSub": "Storage / scan delta",
  "cardinality.rec.scan": "scan",
  "cardinality.rec.status": "Status",
  "cardinality.rec.statusSub": "Signal / decision",
  "cardinality.rec.sustained": "Sustained",
  "cardinality.rec.pending": "Pending",

  // Decision status
  "cardinality.decision.proposed": "Proposed",
  "cardinality.decision.approved": "Approved",
  "cardinality.decision.rejected": "Rejected",
  "cardinality.decision.applied": "Applied",
  "cardinality.decision.rolled_back": "Rolled back",

  // Decision audit log
  "cardinality.changes.title": "Decision Audit Log",
  "cardinality.changes.subtitle": "Approved / rejected tier changes — nothing is auto-applied",
  "cardinality.changes.countLabel": "decisions",
  "cardinality.changes.searchPlaceholder": "Search columns…",
  "cardinality.changes.decision": "Decision",
  "cardinality.changes.decisionSub": "Outcome",
  "cardinality.changes.storageDelta": "Storage Δ",
  "cardinality.changes.storageDeltaSub": "Estimated change",
  "cardinality.changes.approvedBy": "Decided By",
  "cardinality.changes.approvedBySub": "Approver",
  "cardinality.changes.decidedAt": "Decided At",
  "cardinality.changes.decidedAtSub": "Timestamp",

  // Priority
  "cardinality.priority.high": "High",
  "cardinality.priority.medium": "Medium",
  "cardinality.priority.low": "Low",

  // Detail drawer
  "cardinality.detail.title": "Column Detail",
  "cardinality.detail.subtitle": "Cardinality profile, usage, and recommendation",
  "cardinality.detail.signal": "Signal",
  "cardinality.detail.module": "Module",
  "cardinality.detail.status": "Status",
  "cardinality.detail.nonNull": "Non-null Ratio",
  "cardinality.detail.infoTitle": "Column Info",
  "cardinality.detail.recTitle": "Recommendation",
  "cardinality.detail.rawJson": "Raw JSON",
  "cardinality.detail.viewRawJson": "View Raw JSON",

  // Navigation
  "cardinality.nav.explorer": "Cardinality Explorer",
};
