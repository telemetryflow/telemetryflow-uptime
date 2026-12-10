/**
 * Member State enum for MongoDB replica set members.
 */
export enum MemberState {
  PRIMARY = "PRIMARY",
  SECONDARY = "SECONDARY",
  ARBITER = "ARBITER",
  HIDDEN = "HIDDEN",
  DELAYED = "DELAYED",
  STARTUP = "STARTUP",
  RECOVERING = "RECOVERING",
  ROLLBACK = "ROLLBACK",
  REMOVED = "REMOVED",
  UNKNOWN = "UNKNOWN",
}

/**
 * Instance status values.
 */
export enum MongoInstanceStatus {
  HEALTHY = "healthy",
  WARNING = "warning",
  CRITICAL = "critical",
  UNKNOWN = "unknown",
}

/**
 * Replica set status values.
 */
export enum ReplicaSetStatus {
  HEALTHY = "healthy",
  DEGRADED = "degraded",
  NO_PRIMARY = "no_primary",
  UNKNOWN = "unknown",
}
