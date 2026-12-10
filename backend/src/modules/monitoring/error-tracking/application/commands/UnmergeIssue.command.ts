/**
 * UnmergeIssueCommand — spec §11.1 POST /errors/issues/{id}/unmerge.
 * Moves the given fingerprints off the source issue onto a new issue; past
 * aggregates are recomputed by query, not mutated (spec §5.5).
 */
export class UnmergeIssueCommand {
  constructor(
    public readonly tenantId: string,
    public readonly actorId: string | null,
    public readonly issueId: string,
    public readonly fingerprints: string[],
  ) {}
}
