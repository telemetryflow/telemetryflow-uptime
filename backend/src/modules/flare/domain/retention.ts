/**
 * Retention policy helpers for flares — pure, so the age predicate is testable
 * without a database. A flare is expired once it is older than `retentionDays`.
 */

/** The instant before which flares are considered expired. */
export function flareRetentionCutoff(now: Date, retentionDays: number): Date {
  const days = retentionDays > 0 ? retentionDays : 0;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

/** True when `createdAt` is older than the retention window. `days<=0` disables. */
export function isFlareExpired(
  createdAt: Date,
  now: Date,
  retentionDays: number,
): boolean {
  if (retentionDays <= 0) {
    return false;
  }
  return createdAt.getTime() < flareRetentionCutoff(now, retentionDays).getTime();
}
