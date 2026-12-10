/**
 * Graph Registry — QUERY ANALYTICS (QRY + QAN)
 *
 * Thin aggregator — sections live under ./qan/*.
 * Order preserved identical to the original single-array definitions.
 */

import type { GraphDefinition } from "./types";

import { QRY_SUMMARY_GRAPHS } from "./qan/queries";
import { QAN_TREND_GRAPHS } from "./qan/trends";
import { QAN_DRAWER_GRAPHS } from "./qan/detail-drawer";

export const QRY_GRAPHS: GraphDefinition[] = [
  ...QRY_SUMMARY_GRAPHS,
];

export const QAN_GRAPHS: GraphDefinition[] = [
  ...QAN_TREND_GRAPHS,
  ...QAN_DRAWER_GRAPHS,
];
