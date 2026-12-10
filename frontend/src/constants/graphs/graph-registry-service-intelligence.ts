/**
 * Graph Registry — SERVICE INTELLIGENCE (SIN)
 * 4 USE resource trend graphs (SIN10001-4) — Phase 2 "Resources of a Service".
 *
 * Series come from the backend GetServiceApplicationTrendsQuery (real per-app
 * cpu/memory/disk/network time-series from ClickHouse kubernetes_metrics).
 * Zero-baseline when empty — never fabricated.
 */

import type { GraphDefinition } from "./types";

import { SIN_USE_RESOURCES_GRAPHS } from "./service-intelligence/use-resources";
import { SIN_RED_REALTIME_GRAPHS } from "./service-intelligence/red-realtime";
import { SIN_DISCOVER_GRAPHS } from "./service-intelligence/discover";
import { SIN_BACKENDS_GRAPHS } from "./service-intelligence/backends";
import { SIN_CORRELATION_GRAPHS } from "./service-intelligence/correlation";
import { SIN_DETAIL_TRENDS_GRAPHS } from "./service-intelligence/detail-trends";
import { SIN_SLO_SLA_GRAPHS } from "./service-intelligence/slo-sla";

export const SIN_GRAPHS: GraphDefinition[] = [
  ...SIN_USE_RESOURCES_GRAPHS,
  ...SIN_RED_REALTIME_GRAPHS,
  ...SIN_DISCOVER_GRAPHS,
  ...SIN_BACKENDS_GRAPHS,
  ...SIN_CORRELATION_GRAPHS,
  ...SIN_DETAIL_TRENDS_GRAPHS,
  ...SIN_SLO_SLA_GRAPHS,
];
