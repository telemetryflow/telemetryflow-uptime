/**
 * Error Tracking ClickHouse Migrations Index
 *
 * Named-array export so the modular migration runner can discover these
 * (see backend/CLAUDE.md — migration index files MUST export named arrays).
 */
import { CreateErrorEventsTable1711900000001 } from "./1711900000001-CreateErrorEventsTable";
import { CreateErrorIssueStatsViews1711900000002 } from "./1711900000002-CreateErrorIssueStatsViews";

export {
  CreateErrorEventsTable1711900000001,
  CreateErrorIssueStatsViews1711900000002,
};

export const ErrorTrackingClickHouseMigrations = [
  CreateErrorEventsTable1711900000001,
  CreateErrorIssueStatsViews1711900000002,
];
