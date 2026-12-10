// =============================================================================
// i18n Locale — Simplified Chinese (ZH) — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  "cardinality.title": "基数浏览器",
  "cardinality.subtitle":
    "跨每项采集器能力的按列基数、过滤使用情况与分层建议。",

  // Filters
  "cardinality.filter.title": "筛选器",
  "cardinality.filter.searchPlaceholder": "搜索表或列…",
  "cardinality.filter.allCapabilities": "所有能力",
  "cardinality.filter.allSignals": "所有信号",
  "cardinality.filter.allTiers": "所有层级",

  // Tiers
  "cardinality.tier.t1": "键",
  "cardinality.tier.t2": "跳数索引",
  "cardinality.tier.t3": "派生",
  "cardinality.tier.t4": "负载",
  "cardinality.tier.t5": "采样",

  // Charts
  "cardinality.charts.groupTitle": "基数概览",
  "cardinality.charts.tierTitle": "按层级的列",
  "cardinality.charts.tierSubtitle": "T1–T5 的分布",
  "cardinality.charts.tierDescription":
    "已分析的列在五个基数层级上的分布情况。",
  "cardinality.charts.capabilityTitle": "按能力的列",
  "cardinality.charts.capabilitySubtitle": "按采集器能力",
  "cardinality.charts.capabilityDescription":
    "按为该表供数的 TFO-Agent 采集器能力分组的已分析列。",

  // Profiles table
  "cardinality.table.title": "列画像",
  "cardinality.table.subtitle": "按列的基数画像",
  "cardinality.table.countLabel": "列",
  "cardinality.table.searchPlaceholder": "搜索列…",
  "cardinality.table.viewDetail": "查看详情",
  "cardinality.table.column": "列",
  "cardinality.table.columnSub": "属性名称",
  "cardinality.table.tableName": "表",
  "cardinality.table.tableNameSub": "信号表",
  "cardinality.table.capability": "能力",
  "cardinality.table.capabilitySub": "采集器",
  "cardinality.table.tier": "层级",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "基数",
  "cardinality.table.cardinalitySub": "唯一值估算",
  "cardinality.table.growth": "7 天增长",
  "cardinality.table.growthSub": "7 天内的变化",
  "cardinality.table.filterUsage": "过滤使用",
  "cardinality.table.filterUsageSub": "查询次数",
  "cardinality.table.lastProfiled": "最近分析",
  "cardinality.table.lastProfiledSub": "最新采样",

  // Usage table
  "cardinality.usage.title": "过滤使用",
  "cardinality.usage.subtitle": "从查询日志中挖掘的列统计",
  "cardinality.usage.countLabel": "列",
  "cardinality.usage.searchPlaceholder": "搜索列…",
  "cardinality.usage.filterQueries": "过滤查询",
  "cardinality.usage.filterQueriesSub": "被过滤次数",
  "cardinality.usage.selectivity": "平均选择性",
  "cardinality.usage.selectivitySub": "结果 / 扫描",
  "cardinality.usage.p95ScanRows": "P95 扫描行数",
  "cardinality.usage.p95ScanRowsSub": "第 95 百分位",
  "cardinality.usage.interval": "间隔",
  "cardinality.usage.intervalSub": "最新窗口",

  // Recommendations table
  "cardinality.rec.title": "分层建议",
  "cardinality.rec.subtitle": "带成本估算的策略建议——批准即记录一条经审计的决策（不会自动应用）",
  "cardinality.rec.countLabel": "条建议",
  "cardinality.rec.searchPlaceholder": "搜索列…",
  "cardinality.rec.current": "当前",
  "cardinality.rec.currentSub": "现有层级",
  "cardinality.rec.recommended": "推荐",
  "cardinality.rec.recommendedSub": "建议层级",
  "cardinality.rec.priority": "优先级",
  "cardinality.rec.prioritySub": "影响",
  "cardinality.rec.reason": "原因",
  "cardinality.rec.reasonSub": "依据",

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  "cardinality.rec.actionTitle": "操作",
  "cardinality.rec.approve": "批准",
  "cardinality.rec.reject": "拒绝",
  "cardinality.rec.cost": "成本估算",
  "cardinality.rec.costSub": "存储 / 扫描增量",
  "cardinality.rec.scan": "扫描",
  "cardinality.rec.status": "状态",
  "cardinality.rec.statusSub": "信号 / 决策",
  "cardinality.rec.sustained": "持续",
  "cardinality.rec.pending": "待处理",

  // Decision status
  "cardinality.decision.proposed": "已提出",
  "cardinality.decision.approved": "已批准",
  "cardinality.decision.rejected": "已拒绝",
  "cardinality.decision.applied": "已应用",
  "cardinality.decision.rolled_back": "已回滚",

  // Decision audit log
  "cardinality.changes.title": "决策审计日志",
  "cardinality.changes.subtitle": "已批准 / 已拒绝的分层变更——不会自动应用",
  "cardinality.changes.countLabel": "条决策",
  "cardinality.changes.searchPlaceholder": "搜索列…",
  "cardinality.changes.decision": "决策",
  "cardinality.changes.decisionSub": "结果",
  "cardinality.changes.storageDelta": "存储 Δ",
  "cardinality.changes.storageDeltaSub": "估算变化",
  "cardinality.changes.approvedBy": "决策人",
  "cardinality.changes.approvedBySub": "批准人",
  "cardinality.changes.decidedAt": "决策时间",
  "cardinality.changes.decidedAtSub": "时间戳",

  // Priority
  "cardinality.priority.high": "高",
  "cardinality.priority.medium": "中",
  "cardinality.priority.low": "低",

  // Detail drawer
  "cardinality.detail.title": "列详情",
  "cardinality.detail.subtitle": "基数画像、使用情况与建议",
  "cardinality.detail.signal": "信号",
  "cardinality.detail.module": "模块",
  "cardinality.detail.status": "状态",
  "cardinality.detail.nonNull": "非空比例",
  "cardinality.detail.infoTitle": "列信息",
  "cardinality.detail.recTitle": "建议",
  "cardinality.detail.rawJson": "原始 JSON",
  "cardinality.detail.viewRawJson": "查看原始 JSON",

  // Navigation
  "cardinality.nav.explorer": "基数浏览器",
};
