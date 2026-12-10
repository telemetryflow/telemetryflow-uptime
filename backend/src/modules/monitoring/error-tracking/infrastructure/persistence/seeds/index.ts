/**
 * Error Tracking PostgreSQL Seeds Index.
 *
 * Named-array export so the modular seed runner can discover these
 * (see backend/CLAUDE.md). CORE/production seeds only — demo/sample data is
 * served via the frontend mock layer (config.useMock=true), never seeded here.
 */
import { SeedErrorTrackingDefaultProject1711900000010 } from "./1711900000010-seed-error-tracking-default-project";

export const ErrorTrackingSeeds = [
  SeedErrorTrackingDefaultProject1711900000010,
];

export { SeedErrorTrackingDefaultProject1711900000010 };
