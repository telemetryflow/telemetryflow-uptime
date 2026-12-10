// =============================================================================
// i18n Locale — Korean (KO) — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  "cardinality.title": "카디널리티 탐색기",
  "cardinality.subtitle":
    "모든 수집기 기능에 걸친 컬럼별 카디널리티, 필터 사용량, 티어 권장 사항.",

  // Filters
  "cardinality.filter.title": "필터",
  "cardinality.filter.searchPlaceholder": "테이블 또는 컬럼 검색…",
  "cardinality.filter.allCapabilities": "모든 기능",
  "cardinality.filter.allSignals": "모든 시그널",
  "cardinality.filter.allTiers": "모든 티어",

  // Tiers
  "cardinality.tier.t1": "키",
  "cardinality.tier.t2": "스킵 인덱스",
  "cardinality.tier.t3": "파생",
  "cardinality.tier.t4": "페이로드",
  "cardinality.tier.t5": "샘플링",

  // Charts
  "cardinality.charts.groupTitle": "카디널리티 개요",
  "cardinality.charts.tierTitle": "티어별 컬럼",
  "cardinality.charts.tierSubtitle": "T1–T5 전반의 분포",
  "cardinality.charts.tierDescription":
    "프로파일링된 컬럼이 5개 카디널리티 티어에 어떻게 분포되어 있는지.",
  "cardinality.charts.capabilityTitle": "기능별 컬럼",
  "cardinality.charts.capabilitySubtitle": "수집기 기능별",
  "cardinality.charts.capabilityDescription":
    "테이블에 데이터를 공급하는 TFO-Agent 수집기 기능별로 그룹화한 프로파일링 컬럼.",

  // Profiles table
  "cardinality.table.title": "컬럼 프로파일",
  "cardinality.table.subtitle": "컬럼별 카디널리티 프로파일",
  "cardinality.table.countLabel": "컬럼",
  "cardinality.table.searchPlaceholder": "컬럼 검색…",
  "cardinality.table.viewDetail": "세부 정보 보기",
  "cardinality.table.column": "컬럼",
  "cardinality.table.columnSub": "속성 이름",
  "cardinality.table.tableName": "테이블",
  "cardinality.table.tableNameSub": "시그널 테이블",
  "cardinality.table.capability": "기능",
  "cardinality.table.capabilitySub": "수집기",
  "cardinality.table.tier": "티어",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "카디널리티",
  "cardinality.table.cardinalitySub": "고유값 추정치",
  "cardinality.table.growth": "7일 증가",
  "cardinality.table.growthSub": "7일간 변화",
  "cardinality.table.filterUsage": "필터 사용량",
  "cardinality.table.filterUsageSub": "쿼리 수",
  "cardinality.table.lastProfiled": "마지막 프로파일링",
  "cardinality.table.lastProfiledSub": "최근 샘플",

  // Usage table
  "cardinality.usage.title": "필터 사용량",
  "cardinality.usage.subtitle": "쿼리 로그에서 추출한 컬럼 통계",
  "cardinality.usage.countLabel": "컬럼",
  "cardinality.usage.searchPlaceholder": "컬럼 검색…",
  "cardinality.usage.filterQueries": "필터 쿼리",
  "cardinality.usage.filterQueriesSub": "필터링 횟수",
  "cardinality.usage.selectivity": "평균 선택도",
  "cardinality.usage.selectivitySub": "결과 / 스캔",
  "cardinality.usage.p95ScanRows": "P95 스캔 행 수",
  "cardinality.usage.p95ScanRowsSub": "95 백분위수",
  "cardinality.usage.interval": "간격",
  "cardinality.usage.intervalSub": "최근 윈도우",

  // Recommendations table
  "cardinality.rec.title": "티어 권장 사항",
  "cardinality.rec.subtitle": "비용 추정치가 포함된 정책 권장 사항 — 승인하면 감사된 결정으로 기록됩니다 (자동 적용 없음)",
  "cardinality.rec.countLabel": "권장 사항",
  "cardinality.rec.searchPlaceholder": "컬럼 검색…",
  "cardinality.rec.current": "현재",
  "cardinality.rec.currentSub": "현재 티어",
  "cardinality.rec.recommended": "권장",
  "cardinality.rec.recommendedSub": "제안된 티어",
  "cardinality.rec.priority": "우선순위",
  "cardinality.rec.prioritySub": "영향도",
  "cardinality.rec.reason": "사유",
  "cardinality.rec.reasonSub": "근거",

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  "cardinality.rec.actionTitle": "작업",
  "cardinality.rec.approve": "승인",
  "cardinality.rec.reject": "거부",
  "cardinality.rec.cost": "비용 추정치",
  "cardinality.rec.costSub": "스토리지 / 스캔 변화량",
  "cardinality.rec.scan": "스캔",
  "cardinality.rec.status": "상태",
  "cardinality.rec.statusSub": "시그널 / 결정",
  "cardinality.rec.sustained": "지속됨",
  "cardinality.rec.pending": "대기 중",

  // Decision status
  "cardinality.decision.proposed": "제안됨",
  "cardinality.decision.approved": "승인됨",
  "cardinality.decision.rejected": "거부됨",
  "cardinality.decision.applied": "적용됨",
  "cardinality.decision.rolled_back": "롤백됨",

  // Decision audit log
  "cardinality.changes.title": "결정 감사 로그",
  "cardinality.changes.subtitle": "승인 / 거부된 티어 변경 — 자동 적용되는 것은 없습니다",
  "cardinality.changes.countLabel": "결정",
  "cardinality.changes.searchPlaceholder": "컬럼 검색…",
  "cardinality.changes.decision": "결정",
  "cardinality.changes.decisionSub": "결과",
  "cardinality.changes.storageDelta": "스토리지 Δ",
  "cardinality.changes.storageDeltaSub": "예상 변화",
  "cardinality.changes.approvedBy": "결정자",
  "cardinality.changes.approvedBySub": "승인자",
  "cardinality.changes.decidedAt": "결정 시각",
  "cardinality.changes.decidedAtSub": "타임스탬프",

  // Priority
  "cardinality.priority.high": "높음",
  "cardinality.priority.medium": "중간",
  "cardinality.priority.low": "낮음",

  // Detail drawer
  "cardinality.detail.title": "컬럼 세부 정보",
  "cardinality.detail.subtitle": "카디널리티 프로파일, 사용량 및 권장 사항",
  "cardinality.detail.signal": "시그널",
  "cardinality.detail.module": "모듈",
  "cardinality.detail.status": "상태",
  "cardinality.detail.nonNull": "비-Null 비율",
  "cardinality.detail.infoTitle": "컬럼 정보",
  "cardinality.detail.recTitle": "권장 사항",
  "cardinality.detail.rawJson": "원시 JSON",
  "cardinality.detail.viewRawJson": "원시 JSON 보기",

  // Navigation
  "cardinality.nav.explorer": "카디널리티 탐색기",
};
