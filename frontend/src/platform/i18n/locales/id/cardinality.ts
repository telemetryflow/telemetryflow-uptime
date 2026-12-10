// =============================================================================
// i18n Locale — ID — cardinality (Cardinality Explorer)
// =============================================================================

export default {
  "cardinality.title": "Cardinality Explorer",
  "cardinality.subtitle":
    "Kardinalitas per kolom, penggunaan filter, dan rekomendasi tier di seluruh kapabilitas collector.",

  // Filter
  "cardinality.filter.title": "Filter",
  "cardinality.filter.searchPlaceholder": "Cari tabel atau kolom…",
  "cardinality.filter.allCapabilities": "Semua kapabilitas",
  "cardinality.filter.allSignals": "Semua sinyal",
  "cardinality.filter.allTiers": "Semua tier",

  // Tier
  "cardinality.tier.t1": "Kunci",
  "cardinality.tier.t2": "Skip-Index",
  "cardinality.tier.t3": "Turunan",
  "cardinality.tier.t4": "Payload",
  "cardinality.tier.t5": "Sampel",

  // Grafik
  "cardinality.charts.groupTitle": "Ikhtisar Kardinalitas",
  "cardinality.charts.tierTitle": "Kolom per Tier",
  "cardinality.charts.tierSubtitle": "Distribusi T1–T5",
  "cardinality.charts.tierDescription":
    "Sebaran kolom yang diprofilkan di antara lima tier kardinalitas.",
  "cardinality.charts.capabilityTitle": "Kolom per Kapabilitas",
  "cardinality.charts.capabilitySubtitle": "Per kapabilitas collector",
  "cardinality.charts.capabilityDescription":
    "Kolom yang diprofilkan dikelompokkan berdasarkan kapabilitas collector TFO-Agent yang memasok tabel.",

  // Tabel profil
  "cardinality.table.title": "Profil Kolom",
  "cardinality.table.subtitle": "Profil kardinalitas per kolom",
  "cardinality.table.countLabel": "kolom",
  "cardinality.table.searchPlaceholder": "Cari kolom…",
  "cardinality.table.viewDetail": "Lihat detail",
  "cardinality.table.column": "Kolom",
  "cardinality.table.columnSub": "Nama atribut",
  "cardinality.table.tableName": "Tabel",
  "cardinality.table.tableNameSub": "Tabel sinyal",
  "cardinality.table.capability": "Kapabilitas",
  "cardinality.table.capabilitySub": "Collector",
  "cardinality.table.tier": "Tier",
  "cardinality.table.tierSub": "T1–T5",
  "cardinality.table.cardinality": "Kardinalitas",
  "cardinality.table.cardinalitySub": "Estimasi unik",
  "cardinality.table.growth": "Pertumbuhan 7h",
  "cardinality.table.growthSub": "Perubahan 7 hari",
  "cardinality.table.filterUsage": "Penggunaan Filter",
  "cardinality.table.filterUsageSub": "Jumlah kueri",
  "cardinality.table.lastProfiled": "Terakhir Diprofilkan",
  "cardinality.table.lastProfiledSub": "Sampel terbaru",

  // Tabel penggunaan
  "cardinality.usage.title": "Penggunaan Filter",
  "cardinality.usage.subtitle": "Statistik kolom dari log kueri",
  "cardinality.usage.countLabel": "kolom",
  "cardinality.usage.searchPlaceholder": "Cari kolom…",
  "cardinality.usage.filterQueries": "Kueri Filter",
  "cardinality.usage.filterQueriesSub": "Frekuensi difilter",
  "cardinality.usage.selectivity": "Selektivitas Rata-rata",
  "cardinality.usage.selectivitySub": "Hasil / dipindai",
  "cardinality.usage.p95ScanRows": "Baris Pindai P95",
  "cardinality.usage.p95ScanRowsSub": "Persentil ke-95",
  "cardinality.usage.interval": "Interval",
  "cardinality.usage.intervalSub": "Jendela terbaru",

  // Tabel rekomendasi
  "cardinality.rec.title": "Rekomendasi Tier",
  "cardinality.rec.subtitle": "Rekomendasi kebijakan dengan estimasi biaya — setujui untuk mencatat keputusan teraudit (tidak diterapkan otomatis)",
  "cardinality.rec.countLabel": "rekomendasi",
  "cardinality.rec.searchPlaceholder": "Cari kolom…",
  "cardinality.rec.current": "Saat Ini",
  "cardinality.rec.currentSub": "Tier sekarang",
  "cardinality.rec.recommended": "Direkomendasikan",
  "cardinality.rec.recommendedSub": "Tier saran",
  "cardinality.rec.priority": "Prioritas",
  "cardinality.rec.prioritySub": "Dampak",
  "cardinality.rec.reason": "Alasan",
  "cardinality.rec.reasonSub": "Dasar pemikiran",

  // Rekomendasi — Wave 4 (estimasi biaya + hysteresis + alur persetujuan)
  "cardinality.rec.actionTitle": "Aksi",
  "cardinality.rec.approve": "Setujui",
  "cardinality.rec.reject": "Tolak",
  "cardinality.rec.cost": "Estimasi Biaya",
  "cardinality.rec.costSub": "Delta penyimpanan / pindai",
  "cardinality.rec.scan": "pindai",
  "cardinality.rec.status": "Status",
  "cardinality.rec.statusSub": "Sinyal / keputusan",
  "cardinality.rec.sustained": "Stabil",
  "cardinality.rec.pending": "Menunggu",

  // Status keputusan
  "cardinality.decision.proposed": "Diusulkan",
  "cardinality.decision.approved": "Disetujui",
  "cardinality.decision.rejected": "Ditolak",
  "cardinality.decision.applied": "Diterapkan",
  "cardinality.decision.rolled_back": "Dikembalikan",

  // Log audit keputusan
  "cardinality.changes.title": "Log Audit Keputusan",
  "cardinality.changes.subtitle": "Perubahan tier yang disetujui / ditolak — tidak diterapkan otomatis",
  "cardinality.changes.countLabel": "keputusan",
  "cardinality.changes.searchPlaceholder": "Cari kolom…",
  "cardinality.changes.decision": "Keputusan",
  "cardinality.changes.decisionSub": "Hasil",
  "cardinality.changes.storageDelta": "Δ Penyimpanan",
  "cardinality.changes.storageDeltaSub": "Perkiraan perubahan",
  "cardinality.changes.approvedBy": "Diputuskan Oleh",
  "cardinality.changes.approvedBySub": "Penyetuju",
  "cardinality.changes.decidedAt": "Waktu Keputusan",
  "cardinality.changes.decidedAtSub": "Stempel waktu",

  // Prioritas
  "cardinality.priority.high": "Tinggi",
  "cardinality.priority.medium": "Sedang",
  "cardinality.priority.low": "Rendah",

  // Panel detail
  "cardinality.detail.title": "Detail Kolom",
  "cardinality.detail.subtitle": "Profil kardinalitas, penggunaan, dan rekomendasi",
  "cardinality.detail.signal": "Sinyal",
  "cardinality.detail.module": "Modul",
  "cardinality.detail.status": "Status",
  "cardinality.detail.nonNull": "Rasio Non-null",
  "cardinality.detail.infoTitle": "Info Kolom",
  "cardinality.detail.recTitle": "Rekomendasi",
  "cardinality.detail.rawJson": "Raw JSON",
  "cardinality.detail.viewRawJson": "Lihat Raw JSON",

  // Navigasi
  "cardinality.nav.explorer": "Cardinality Explorer",
};
