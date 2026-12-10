export type PredictionHorizon = '1h' | '6h' | '24h' | '7d';

export const HORIZON_MS: Record<PredictionHorizon, number> = {
  '1h': 3_600_000,
  '6h': 21_600_000,
  '24h': 86_400_000,
  '7d': 604_800_000,
};
