/**
 * useCorrelationHub — the centralized cross-signal Correlation engine for the
 * Service Intelligence "Correlation" tab.
 *
 * It takes a selected service (entity anchor) and, using ONLY existing real
 * Service Intelligence endpoints, assembles every available time-series for that
 * service across signal families — Traces (RED), Infra (USE: CPU/Mem/Disk;
 * agent-collected), Network (I/O), and Logs (volume + error-log rate derived
 * from the correlated-log rows) — then aligns them on a shared time grid and
 * computes a Pearson correlation matrix + a "what moves with this metric" ranking.
 *
 * A second mode (metric-first, cross-service) correlates ONE signal across the
 * top services so you can see which services move together on that metric.
 *
 * Nothing is fabricated: a signal with no real points simply drops out, and an
 * uncomputable correlation renders as "—".
 */

import { computed, ref, watch, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import { serviceIntelligenceApi } from "@/api/service-intelligence";
import type {
  ServiceNode,
  ServiceCorrelatedLog,
} from "@/api/service-intelligence";
import {
  chooseStep,
  correlationMatrix,
  rankAgainst,
  normalizeForOverlay,
  logCountsSeries,
  type SignalSeries,
  type SignalSource,
  type CorrelationCell,
  type RankedCorrelation,
  type TimePoint,
} from "./correlationEngine";

export type CorrelationMode = "entity" | "crossService";

/** Error-level OTEL severity for the error-log series. */
const ERROR_SEVERITY_MIN = 17;
/** Cap on how many services the cross-service mode fetches in parallel. */
const CROSS_SERVICE_LIMIT = 6;

/** Catalogue of the signals the entity hub can surface, in display order. */
interface SignalDef {
  key: string;
  source: SignalSource;
  unit: string;
  labelKey: string;
}

const SIGNAL_DEFS: SignalDef[] = [
  { key: "traces.requestRate", source: "traces", unit: "req/min", labelKey: "monitoring.serviceIntelligence.correlation.signal.requestRate" },
  { key: "traces.errorRate", source: "traces", unit: "%", labelKey: "monitoring.serviceIntelligence.correlation.signal.errorRate" },
  { key: "traces.latency", source: "traces", unit: "ms", labelKey: "monitoring.serviceIntelligence.correlation.signal.latency" },
  { key: "infra.cpu", source: "infra", unit: "mCPU", labelKey: "monitoring.serviceIntelligence.correlation.signal.cpu" },
  { key: "infra.memory", source: "infra", unit: "Mi", labelKey: "monitoring.serviceIntelligence.correlation.signal.memory" },
  { key: "infra.disk", source: "infra", unit: "Mi", labelKey: "monitoring.serviceIntelligence.correlation.signal.disk" },
  { key: "network.io", source: "network", unit: "B/s", labelKey: "monitoring.serviceIntelligence.correlation.signal.network" },
  { key: "logs.volume", source: "logs", unit: "count", labelKey: "monitoring.serviceIntelligence.correlation.signal.logVolume" },
  { key: "logs.errors", source: "logs", unit: "count", labelKey: "monitoring.serviceIntelligence.correlation.signal.errorLogs" },
];

export interface OverlaySeries {
  key: string;
  label: string;
  source: SignalSource;
  points: TimePoint[];
}

export function useCorrelationHub(
  selectedService: Ref<ServiceNode | null>,
  services: Ref<ServiceNode[]>,
  logs: Ref<ServiceCorrelatedLog[]>,
) {
  const { t } = useI18n();
  const appStore = useAppStore();

  const mode = ref<CorrelationMode>("entity");
  const loading = ref(false);
  const primaryKey = ref<string>("traces.errorRate");
  /** The metric correlated across services in cross-service mode. */
  const crossSignalKey = ref<string>("infra.cpu");

  // Raw series assembled for the current selection.
  const signals = ref<SignalSeries[]>([]);

  const windowIso = () => ({
    from: new Date(appStore.globalTimeRange.start).toISOString(),
    to: new Date(appStore.globalTimeRange.end).toISOString(),
  });

  // ── Entity mode: assemble every signal for one service ─────────────────────
  async function loadEntity(service: ServiceNode | null) {
    if (!service) {
      signals.value = [];
      return;
    }
    loading.value = true;
    try {
      const { from, to } = windowIso();
      const params = { name: service.name, namespace: service.namespace, from, to };
      const [redUse, resources] = await Promise.all([
        serviceIntelligenceApi.getServiceRedUse(service.id, params),
        serviceIntelligenceApi.getServiceResources(service.id, params),
      ]);

      // Derive the bucket step from the WIDEST available series, not just
      // latency — otherwise an absent latency series collapses the step to the
      // 60s default and buckets the log series too coarsely for a narrow window.
      const stepBasis: TimePoint[] = [
        ...(redUse.timeSeries.latency ?? []),
        ...(redUse.timeSeries.requestRate ?? []),
        ...(resources.trends.cpu ?? redUse.use.cpu ?? []),
        ...(resources.trends.network ?? redUse.use.network ?? []),
      ];
      const step = chooseStep([
        { key: "x", label: "", source: "traces", unit: "", points: stepBasis },
      ]);

      const raw: Record<string, TimePoint[]> = {
        "traces.requestRate": redUse.timeSeries.requestRate ?? [],
        "traces.errorRate": redUse.timeSeries.errorRate ?? [],
        "traces.latency": redUse.timeSeries.latency ?? [],
        "infra.cpu": resources.trends.cpu ?? redUse.use.cpu ?? [],
        "infra.memory": resources.trends.memory ?? redUse.use.memory ?? [],
        "infra.disk": resources.trends.disk ?? redUse.use.disk ?? [],
        "network.io": resources.trends.network ?? redUse.use.network ?? [],
        "logs.volume": logCountsSeries(logs.value, step),
        "logs.errors": logCountsSeries(logs.value, step, ERROR_SEVERITY_MIN),
      };

      // Keep only signals with real data points.
      signals.value = SIGNAL_DEFS.map((def) => ({
        key: def.key,
        label: t(def.labelKey),
        source: def.source,
        unit: def.unit,
        points: raw[def.key] ?? [],
      })).filter((s) => s.points.length > 0);

      // If the chosen primary dropped out, fall back to the first available.
      if (!signals.value.some((s) => s.key === primaryKey.value)) {
        primaryKey.value = signals.value[0]?.key ?? "traces.errorRate";
      }
    } finally {
      loading.value = false;
    }
  }

  // ── Cross-service mode: one metric across the top services ─────────────────
  async function fetchSignalForService(
    service: ServiceNode,
    signalKey: string,
  ): Promise<TimePoint[]> {
    const { from, to } = windowIso();
    const params = { name: service.name, namespace: service.namespace, from, to };
    // Log-derived series require the per-service correlated-logs endpoint, which
    // is not part of this fetch path — never silently fall through to CPU data.
    // Cross-service mode excludes log signals (see crossSignalOptions), and this
    // guard is the defensive backstop.
    if (signalKey.startsWith("logs.")) return [];
    if (signalKey.startsWith("traces.")) {
      const r = await serviceIntelligenceApi.getServiceRedUse(service.id, params);
      if (signalKey === "traces.requestRate") return r.timeSeries.requestRate ?? [];
      if (signalKey === "traces.errorRate") return r.timeSeries.errorRate ?? [];
      return r.timeSeries.latency ?? [];
    }
    const res = await serviceIntelligenceApi.getServiceResources(service.id, params);
    if (signalKey === "infra.memory") return res.trends.memory ?? [];
    if (signalKey === "infra.disk") return res.trends.disk ?? [];
    if (signalKey === "network.io") return res.trends.network ?? [];
    return res.trends.cpu ?? [];
  }

  async function loadCrossService() {
    const top = services.value.slice(0, CROSS_SERVICE_LIMIT);
    if (top.length === 0) {
      signals.value = [];
      return;
    }
    loading.value = true;
    try {
      const results = await Promise.all(
        top.map(async (svc) => ({
          svc,
          points: await fetchSignalForService(svc, crossSignalKey.value),
        })),
      );
      const def = SIGNAL_DEFS.find((d) => d.key === crossSignalKey.value);
      signals.value = results
        .filter((r) => r.points.length > 0)
        .map((r) => ({
          key: r.svc.id,
          label: r.svc.displayName || r.svc.name,
          source: def?.source ?? "infra",
          unit: def?.unit ?? "",
          points: r.points,
        }));
      if (!signals.value.some((s) => s.key === primaryKey.value)) {
        primaryKey.value = signals.value[0]?.key ?? "";
      }
    } finally {
      loading.value = false;
    }
  }

  function reload() {
    if (mode.value === "entity") return loadEntity(selectedService.value);
    return loadCrossService();
  }

  // ── Derived correlation model ──────────────────────────────────────────────
  const step = computed(() => chooseStep(signals.value));

  const matrix = computed<CorrelationCell[]>(() =>
    signals.value.length > 1 ? correlationMatrix(signals.value, step.value) : [],
  );

  const ranked = computed<RankedCorrelation[]>(() =>
    signals.value.length > 1
      ? rankAgainst(signals.value, primaryKey.value, step.value)
      : [],
  );

  const overlay = computed<OverlaySeries[]>(() =>
    signals.value.map((s) => ({
      key: s.key,
      label: s.label,
      source: s.source,
      points: normalizeForOverlay(s.points),
    })),
  );

  const availableSignals = computed(() =>
    signals.value.map((s) => ({
      key: s.key,
      label: s.label,
      source: s.source,
      unit: s.unit,
    })),
  );

  // ── Stat rollup ────────────────────────────────────────────────────────────
  const strongest = computed<RankedCorrelation | null>(() => {
    const withR = ranked.value.filter((r) => r.r !== null);
    if (!withR.length) return null;
    return withR.reduce((a, b) =>
      Math.abs(b.r as number) > Math.abs(a.r as number) ? b : a,
    );
  });

  const strongestInverse = computed<RankedCorrelation | null>(() => {
    const neg = ranked.value.filter((r) => r.r !== null && (r.r as number) < 0);
    if (!neg.length) return null;
    return neg.reduce((a, b) => ((b.r as number) < (a.r as number) ? b : a));
  });

  const signalCount = computed(() => signals.value.length);

  // ── Reactivity ─────────────────────────────────────────────────────────────
  watch(selectedService, () => {
    if (mode.value === "entity") void loadEntity(selectedService.value);
  });
  watch(mode, () => void reload());
  watch(crossSignalKey, () => {
    if (mode.value === "crossService") void loadCrossService();
  });
  watch(
    () => appStore.globalTimeRange,
    () => void reload(),
    { deep: true },
  );
  // Re-derive the logs-based signals when the parent refetches correlated logs.
  watch(logs, () => {
    if (mode.value === "entity" && selectedService.value) {
      void loadEntity(selectedService.value);
    }
  });

  return {
    mode,
    loading,
    primaryKey,
    crossSignalKey,
    signals,
    matrix,
    ranked,
    overlay,
    availableSignals,
    strongest,
    strongestInverse,
    signalCount,
    reload,
    SIGNAL_DEFS,
  };
}
