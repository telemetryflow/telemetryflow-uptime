/**
 * MergeIssuesCommand — spec §11.1 POST /errors/issues/merge.
 * Re-points the source issues' fingerprints at the target issue and records a
 * merge activity row on the target. Old events are not rewritten (spec §5.5).
 */
export class MergeIssuesCommand {
  constructor(
    public readonly tenantId: string,
    public readonly actorId: string | null,
    public readonly targetId: string,
    public readonly sourceIds: string[],
  ) {}
}
