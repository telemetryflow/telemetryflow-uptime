import type { GraphDefinition } from "./types";

import { SVM_SERVICE_GRAPHS } from "./service-map/service-graphs";
import { SVM_APP_DETAIL_TREND_GRAPHS } from "./service-map/app-detail-trends";
import { SVM_DEPENDENCY_DETAIL_TREND_GRAPHS } from "./service-map/dependency-detail-trends";
import { SVM_SERVICE_DETAIL_TREND_GRAPHS } from "./service-map/service-detail-trends";

/**
 * Graph Registry — SERVICE-MAP
 *
 * Aggregated from per-section files under ./service-map/*.
 * Order preserved identical to the original single-array definition.
 */
export const SVM_GRAPHS: GraphDefinition[] = [
  ...SVM_SERVICE_GRAPHS,
  ...SVM_APP_DETAIL_TREND_GRAPHS,
  ...SVM_DEPENDENCY_DETAIL_TREND_GRAPHS,
  ...SVM_SERVICE_DETAIL_TREND_GRAPHS,
];
