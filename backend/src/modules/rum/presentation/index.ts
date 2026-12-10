// RUM presentation layer barrel.
// Wave 3 — browser-safe OTLP/beacon ingestion edge (public-key auth, origin allowlist).
export { RumIngestController } from './controllers/RumIngest.controller';
export { RumAppsController } from './controllers/RumApps.controller';
export { RumReadController } from './controllers/RumRead.controller';
export {
  RumIngestionAuthGuard,
  TFO_RUM_KEY_HEADER,
  TFO_RUM_QUERY_PARAM,
  RUM_PUBLIC_KEY_PREFIX,
} from './guards/RumIngestionAuth.guard';
export type { RumAuthenticatedRequest } from './guards/RumIngestionAuth.guard';
export * from './services';
export { RumBeaconRequest } from './dto/RumBeacon.request';
