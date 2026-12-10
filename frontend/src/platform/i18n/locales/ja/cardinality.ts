// =============================================================================
// i18n Locale — Japanese (JA) — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  'cardinality.title': 'カーディナリティエクスプローラー',
  'cardinality.subtitle':
    'すべてのコレクター機能にわたる、列単位のカーディナリティ、フィルター使用状況、ティア推奨。',

  // Filters
  'cardinality.filter.title': 'フィルター',
  'cardinality.filter.searchPlaceholder': 'テーブルまたは列を検索…',
  'cardinality.filter.allCapabilities': 'すべての機能',
  'cardinality.filter.allSignals': 'すべてのシグナル',
  'cardinality.filter.allTiers': 'すべてのティア',

  // Tiers
  'cardinality.tier.t1': 'キー',
  'cardinality.tier.t2': 'スキップインデックス',
  'cardinality.tier.t3': '派生',
  'cardinality.tier.t4': 'ペイロード',
  'cardinality.tier.t5': 'サンプリング',

  // Charts
  'cardinality.charts.groupTitle': 'カーディナリティ概要',
  'cardinality.charts.tierTitle': 'ティア別の列',
  'cardinality.charts.tierSubtitle': 'T1〜T5 の分布',
  'cardinality.charts.tierDescription':
    'プロファイルされた列が5つのカーディナリティティアにどのように分散しているか。',
  'cardinality.charts.capabilityTitle': '機能別の列',
  'cardinality.charts.capabilitySubtitle': 'コレクター機能ごと',
  'cardinality.charts.capabilityDescription':
    'テーブルにデータを供給する TFO-Agent コレクター機能ごとにグループ化されたプロファイル済みの列。',

  // Profiles table
  'cardinality.table.title': '列プロファイル',
  'cardinality.table.subtitle': '列単位のカーディナリティプロファイル',
  'cardinality.table.countLabel': '列',
  'cardinality.table.searchPlaceholder': '列を検索…',
  'cardinality.table.viewDetail': '詳細を表示',
  'cardinality.table.column': '列',
  'cardinality.table.columnSub': '属性名',
  'cardinality.table.tableName': 'テーブル',
  'cardinality.table.tableNameSub': 'シグナルテーブル',
  'cardinality.table.capability': '機能',
  'cardinality.table.capabilitySub': 'コレクター',
  'cardinality.table.tier': 'ティア',
  'cardinality.table.tierSub': 'T1〜T5',
  'cardinality.table.cardinality': 'カーディナリティ',
  'cardinality.table.cardinalitySub': 'ユニーク推定値',
  'cardinality.table.growth': '7日間の増加',
  'cardinality.table.growthSub': '7日間の変化',
  'cardinality.table.filterUsage': 'フィルター使用状況',
  'cardinality.table.filterUsageSub': 'クエリ数',
  'cardinality.table.lastProfiled': '最終プロファイル',
  'cardinality.table.lastProfiledSub': '最新サンプル',

  // Usage table
  'cardinality.usage.title': 'フィルター使用状況',
  'cardinality.usage.subtitle': 'クエリログから抽出した列統計',
  'cardinality.usage.countLabel': '列',
  'cardinality.usage.searchPlaceholder': '列を検索…',
  'cardinality.usage.filterQueries': 'フィルタークエリ',
  'cardinality.usage.filterQueriesSub': 'フィルターされた回数',
  'cardinality.usage.selectivity': '平均選択度',
  'cardinality.usage.selectivitySub': '結果 / スキャン',
  'cardinality.usage.p95ScanRows': 'P95 スキャン行数',
  'cardinality.usage.p95ScanRowsSub': '95パーセンタイル',
  'cardinality.usage.interval': '間隔',
  'cardinality.usage.intervalSub': '最新ウィンドウ',

  // Recommendations table
  'cardinality.rec.title': 'ティア推奨',
  'cardinality.rec.subtitle': 'コスト見積もり付きのポリシー推奨 — 承認すると監査された決定が記録されます(自動適用はされません)',
  'cardinality.rec.countLabel': '件の推奨',
  'cardinality.rec.searchPlaceholder': '列を検索…',
  'cardinality.rec.current': '現在',
  'cardinality.rec.currentSub': '現在のティア',
  'cardinality.rec.recommended': '推奨',
  'cardinality.rec.recommendedSub': '推奨ティア',
  'cardinality.rec.priority': '優先度',
  'cardinality.rec.prioritySub': '影響',
  'cardinality.rec.reason': '理由',
  'cardinality.rec.reasonSub': '根拠',

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  'cardinality.rec.actionTitle': 'アクション',
  'cardinality.rec.approve': '承認',
  'cardinality.rec.reject': '却下',
  'cardinality.rec.cost': 'コスト見積もり',
  'cardinality.rec.costSub': 'ストレージ / スキャンの差分',
  'cardinality.rec.scan': 'スキャン',
  'cardinality.rec.status': 'ステータス',
  'cardinality.rec.statusSub': 'シグナル / 決定',
  'cardinality.rec.sustained': '持続',
  'cardinality.rec.pending': '保留中',

  // Decision status
  'cardinality.decision.proposed': '提案済み',
  'cardinality.decision.approved': '承認済み',
  'cardinality.decision.rejected': '却下済み',
  'cardinality.decision.applied': '適用済み',
  'cardinality.decision.rolled_back': 'ロールバック済み',

  // Decision audit log
  'cardinality.changes.title': '決定監査ログ',
  'cardinality.changes.subtitle': '承認 / 却下されたティア変更 — 自動適用はされません',
  'cardinality.changes.countLabel': '件の決定',
  'cardinality.changes.searchPlaceholder': '列を検索…',
  'cardinality.changes.decision': '決定',
  'cardinality.changes.decisionSub': '結果',
  'cardinality.changes.storageDelta': 'ストレージ Δ',
  'cardinality.changes.storageDeltaSub': '推定変化量',
  'cardinality.changes.approvedBy': '決定者',
  'cardinality.changes.approvedBySub': '承認者',
  'cardinality.changes.decidedAt': '決定日時',
  'cardinality.changes.decidedAtSub': 'タイムスタンプ',

  // Priority
  'cardinality.priority.high': '高',
  'cardinality.priority.medium': '中',
  'cardinality.priority.low': '低',

  // Detail drawer
  'cardinality.detail.title': '列の詳細',
  'cardinality.detail.subtitle': 'カーディナリティプロファイル、使用状況、推奨',
  'cardinality.detail.signal': 'シグナル',
  'cardinality.detail.module': 'モジュール',
  'cardinality.detail.status': 'ステータス',
  'cardinality.detail.nonNull': '非 NULL 比率',
  'cardinality.detail.infoTitle': '列情報',
  'cardinality.detail.recTitle': '推奨',
  'cardinality.detail.rawJson': 'Raw JSON',
  'cardinality.detail.viewRawJson': 'Raw JSON を表示',

  // Navigation
  'cardinality.nav.explorer': 'カーディナリティエクスプローラー',
};
