// =============================================================================
// i18n Locale — ZH-TW — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  "cardinality.title": "基數探索器",
  "cardinality.subtitle":
    "跨每個收集器能力的每欄基數、篩選使用情形與層級建議。",

  // Filters
  "cardinality.filter.title": "篩選條件",
  "cardinality.filter.searchPlaceholder": "搜尋資料表或欄位…",
  "cardinality.filter.allCapabilities": "所有能力",
  "cardinality.filter.allSignals": "所有訊號",
  "cardinality.filter.allTiers": "所有層級",

  // Tiers
  "cardinality.tier.t1": "鍵",
  "cardinality.tier.t2": "Skip-Index",
  "cardinality.tier.t3": "衍生",
  "cardinality.tier.t4": "酬載",
  "cardinality.tier.t5": "取樣",

  // Charts
  "cardinality.charts.groupTitle": "基數總覽",
  "cardinality.charts.tierTitle": "依層級的欄位",
  "cardinality.charts.tierSubtitle": "T1–T5 的分布",
  "cardinality.charts.tierDescription":
    "已剖析欄位在五個基數層級間的分布情形。",
  "cardinality.charts.capabilityTitle": "依能力的欄位",
  "cardinality.charts.capabilitySubtitle": "依收集器能力",
  "cardinality.charts.capabilityDescription":
    "依餵送該資料表的 TFO-Agent 收集器能力分組的已剖析欄位。",

  // Profiles table
  "cardinality.table.title": "欄位剖析",
  "cardinality.table.subtitle": "每欄基數剖析",
  "cardinality.table.countLabel": "個欄位",
  "cardinality.table.searchPlaceholder": "搜尋欄位…",
  "cardinality.table.viewDetail": "檢視詳細資料",
  "cardinality.table.column": "欄位",
  "cardinality.table.columnSub": "屬性名稱",
  "cardinality.table.tableName": "資料表",
  "cardinality.table.tableNameSub": "訊號資料表",
  "cardinality.table.capability": "能力",
  "cardinality.table.capabilitySub": "收集器",
  "cardinality.table.tier": "層級",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "基數",
  "cardinality.table.cardinalitySub": "不重複估計值",
  "cardinality.table.growth": "7 天成長",
  "cardinality.table.growthSub": "7 天內的變化",
  "cardinality.table.filterUsage": "篩選使用情形",
  "cardinality.table.filterUsageSub": "查詢次數",
  "cardinality.table.lastProfiled": "上次剖析",
  "cardinality.table.lastProfiledSub": "最新取樣",

  // Usage table
  "cardinality.usage.title": "篩選使用情形",
  "cardinality.usage.subtitle": "從查詢日誌挖掘的欄位統計",
  "cardinality.usage.countLabel": "個欄位",
  "cardinality.usage.searchPlaceholder": "搜尋欄位…",
  "cardinality.usage.filterQueries": "篩選查詢",
  "cardinality.usage.filterQueriesSub": "篩選次數",
  "cardinality.usage.selectivity": "平均選擇性",
  "cardinality.usage.selectivitySub": "結果 / 已掃描",
  "cardinality.usage.p95ScanRows": "P95 掃描列數",
  "cardinality.usage.p95ScanRowsSub": "第 95 百分位數",
  "cardinality.usage.interval": "間隔",
  "cardinality.usage.intervalSub": "最新時間窗",

  // Recommendations table
  "cardinality.rec.title": "層級建議",
  "cardinality.rec.subtitle": "附成本估計的政策建議 — 核准以記錄可稽核的決定（不會自動套用）",
  "cardinality.rec.countLabel": "項建議",
  "cardinality.rec.searchPlaceholder": "搜尋欄位…",
  "cardinality.rec.current": "目前",
  "cardinality.rec.currentSub": "現行層級",
  "cardinality.rec.recommended": "建議",
  "cardinality.rec.recommendedSub": "建議層級",
  "cardinality.rec.priority": "優先順序",
  "cardinality.rec.prioritySub": "影響",
  "cardinality.rec.reason": "原因",
  "cardinality.rec.reasonSub": "理由",

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  "cardinality.rec.actionTitle": "操作",
  "cardinality.rec.approve": "核准",
  "cardinality.rec.reject": "拒絕",
  "cardinality.rec.cost": "成本估計",
  "cardinality.rec.costSub": "儲存 / 掃描差異",
  "cardinality.rec.scan": "掃描",
  "cardinality.rec.status": "狀態",
  "cardinality.rec.statusSub": "訊號 / 決定",
  "cardinality.rec.sustained": "持續",
  "cardinality.rec.pending": "待處理",

  // Decision status
  "cardinality.decision.proposed": "已提議",
  "cardinality.decision.approved": "已核准",
  "cardinality.decision.rejected": "已拒絕",
  "cardinality.decision.applied": "已套用",
  "cardinality.decision.rolled_back": "已復原",

  // Decision audit log
  "cardinality.changes.title": "決定稽核日誌",
  "cardinality.changes.subtitle": "已核准 / 已拒絕的層級變更 — 不會自動套用",
  "cardinality.changes.countLabel": "項決定",
  "cardinality.changes.searchPlaceholder": "搜尋欄位…",
  "cardinality.changes.decision": "決定",
  "cardinality.changes.decisionSub": "結果",
  "cardinality.changes.storageDelta": "儲存 Δ",
  "cardinality.changes.storageDeltaSub": "估計變化",
  "cardinality.changes.approvedBy": "決定者",
  "cardinality.changes.approvedBySub": "核准者",
  "cardinality.changes.decidedAt": "決定時間",
  "cardinality.changes.decidedAtSub": "時間戳記",

  // Priority
  "cardinality.priority.high": "高",
  "cardinality.priority.medium": "中",
  "cardinality.priority.low": "低",

  // Detail drawer
  "cardinality.detail.title": "欄位詳細資料",
  "cardinality.detail.subtitle": "基數剖析、使用情形與建議",
  "cardinality.detail.signal": "訊號",
  "cardinality.detail.module": "模組",
  "cardinality.detail.status": "狀態",
  "cardinality.detail.nonNull": "非 null 比率",
  "cardinality.detail.infoTitle": "欄位資訊",
  "cardinality.detail.recTitle": "建議",
  "cardinality.detail.rawJson": "原始 JSON",
  "cardinality.detail.viewRawJson": "檢視原始 JSON",

  // Navigation
  "cardinality.nav.explorer": "基數探索器",
};
