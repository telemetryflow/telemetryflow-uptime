// =============================================================================
// i18n Locale — German (DE) — cardinality (Cardinality Explorer: profiles / usage / recs)
// =============================================================================

export default {
  "cardinality.title": "Kardinalitäts-Explorer",
  "cardinality.subtitle":
    "Spaltenbezogene Kardinalität, Filternutzung und Tier-Empfehlungen über jede Collector-Fähigkeit hinweg.",

  // Filters
  "cardinality.filter.title": "Filter",
  "cardinality.filter.searchPlaceholder": "Tabelle oder Spalte suchen…",
  "cardinality.filter.allCapabilities": "Alle Fähigkeiten",
  "cardinality.filter.allSignals": "Alle Signale",
  "cardinality.filter.allTiers": "Alle Tiers",

  // Tiers
  "cardinality.tier.t1": "Schlüssel",
  "cardinality.tier.t2": "Skip-Index",
  "cardinality.tier.t3": "Abgeleitet",
  "cardinality.tier.t4": "Payload",
  "cardinality.tier.t5": "Gesampelt",

  // Charts
  "cardinality.charts.groupTitle": "Kardinalitätsübersicht",
  "cardinality.charts.tierTitle": "Spalten nach Tier",
  "cardinality.charts.tierSubtitle": "Verteilung über T1–T5",
  "cardinality.charts.tierDescription":
    "Wie profilierte Spalten über die fünf Kardinalitäts-Tiers verteilt sind.",
  "cardinality.charts.capabilityTitle": "Spalten nach Fähigkeit",
  "cardinality.charts.capabilitySubtitle": "Pro Collector-Fähigkeit",
  "cardinality.charts.capabilityDescription":
    "Profilierte Spalten gruppiert nach der TFO-Agent-Collector-Fähigkeit, die die Tabelle speist.",

  // Profiles table
  "cardinality.table.title": "Spaltenprofile",
  "cardinality.table.subtitle": "Spaltenbezogene Kardinalitätsprofile",
  "cardinality.table.countLabel": "Spalten",
  "cardinality.table.searchPlaceholder": "Spalten suchen…",
  "cardinality.table.viewDetail": "Detail anzeigen",
  "cardinality.table.column": "Spalte",
  "cardinality.table.columnSub": "Attributname",
  "cardinality.table.tableName": "Tabelle",
  "cardinality.table.tableNameSub": "Signaltabelle",
  "cardinality.table.capability": "Fähigkeit",
  "cardinality.table.capabilitySub": "Collector",
  "cardinality.table.tier": "Tier",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "Kardinalität",
  "cardinality.table.cardinalitySub": "Schätzung eindeutiger Werte",
  "cardinality.table.growth": "Wachstum 7 Tage",
  "cardinality.table.growthSub": "Änderung über 7 Tage",
  "cardinality.table.filterUsage": "Filternutzung",
  "cardinality.table.filterUsageSub": "Abfrageanzahl",
  "cardinality.table.lastProfiled": "Zuletzt profiliert",
  "cardinality.table.lastProfiledSub": "Letzte Stichprobe",

  // Usage table
  "cardinality.usage.title": "Filternutzung",
  "cardinality.usage.subtitle": "Aus Abfrage-Logs gewonnene Spaltenstatistiken",
  "cardinality.usage.countLabel": "Spalten",
  "cardinality.usage.searchPlaceholder": "Spalten suchen…",
  "cardinality.usage.filterQueries": "Filterabfragen",
  "cardinality.usage.filterQueriesSub": "Anzahl Filterungen",
  "cardinality.usage.selectivity": "Ø Selektivität",
  "cardinality.usage.selectivitySub": "Ergebnis / gescannt",
  "cardinality.usage.p95ScanRows": "P95-Scan-Zeilen",
  "cardinality.usage.p95ScanRowsSub": "95. Perzentil",
  "cardinality.usage.interval": "Intervall",
  "cardinality.usage.intervalSub": "Letztes Fenster",

  // Recommendations table
  "cardinality.rec.title": "Tier-Empfehlungen",
  "cardinality.rec.subtitle": "Richtlinienempfehlungen mit Kostenschätzung — genehmigen Sie, um eine auditierte Entscheidung festzuhalten (nichts wird automatisch angewendet)",
  "cardinality.rec.countLabel": "Empfehlungen",
  "cardinality.rec.searchPlaceholder": "Spalten suchen…",
  "cardinality.rec.current": "Aktuell",
  "cardinality.rec.currentSub": "Aktuelles Tier",
  "cardinality.rec.recommended": "Empfohlen",
  "cardinality.rec.recommendedSub": "Vorgeschlagenes Tier",
  "cardinality.rec.priority": "Priorität",
  "cardinality.rec.prioritySub": "Auswirkung",
  "cardinality.rec.reason": "Grund",
  "cardinality.rec.reasonSub": "Begründung",

  // Recommendations — Wave 4 (cost estimate + hysteresis + approve workflow)
  "cardinality.rec.actionTitle": "Aktion",
  "cardinality.rec.approve": "Genehmigen",
  "cardinality.rec.reject": "Ablehnen",
  "cardinality.rec.cost": "Kostenschätzung",
  "cardinality.rec.costSub": "Speicher-/Scan-Delta",
  "cardinality.rec.scan": "Scan",
  "cardinality.rec.status": "Status",
  "cardinality.rec.statusSub": "Signal / Entscheidung",
  "cardinality.rec.sustained": "Anhaltend",
  "cardinality.rec.pending": "Ausstehend",

  // Decision status
  "cardinality.decision.proposed": "Vorgeschlagen",
  "cardinality.decision.approved": "Genehmigt",
  "cardinality.decision.rejected": "Abgelehnt",
  "cardinality.decision.applied": "Angewendet",
  "cardinality.decision.rolled_back": "Zurückgerollt",

  // Decision audit log
  "cardinality.changes.title": "Entscheidungs-Audit-Log",
  "cardinality.changes.subtitle": "Genehmigte / abgelehnte Tier-Änderungen — nichts wird automatisch angewendet",
  "cardinality.changes.countLabel": "Entscheidungen",
  "cardinality.changes.searchPlaceholder": "Spalten suchen…",
  "cardinality.changes.decision": "Entscheidung",
  "cardinality.changes.decisionSub": "Ergebnis",
  "cardinality.changes.storageDelta": "Speicher-Δ",
  "cardinality.changes.storageDeltaSub": "Geschätzte Änderung",
  "cardinality.changes.approvedBy": "Entschieden von",
  "cardinality.changes.approvedBySub": "Genehmiger",
  "cardinality.changes.decidedAt": "Entschieden am",
  "cardinality.changes.decidedAtSub": "Zeitstempel",

  // Priority
  "cardinality.priority.high": "Hoch",
  "cardinality.priority.medium": "Mittel",
  "cardinality.priority.low": "Niedrig",

  // Detail drawer
  "cardinality.detail.title": "Spaltendetail",
  "cardinality.detail.subtitle": "Kardinalitätsprofil, Nutzung und Empfehlung",
  "cardinality.detail.signal": "Signal",
  "cardinality.detail.module": "Modul",
  "cardinality.detail.status": "Status",
  "cardinality.detail.nonNull": "Nicht-Null-Verhältnis",
  "cardinality.detail.infoTitle": "Spalteninfo",
  "cardinality.detail.recTitle": "Empfehlung",
  "cardinality.detail.rawJson": "Raw JSON",
  "cardinality.detail.viewRawJson": "Raw JSON anzeigen",

  // Navigation
  "cardinality.nav.explorer": "Kardinalitäts-Explorer",
};
