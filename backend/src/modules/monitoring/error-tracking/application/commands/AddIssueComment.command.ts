/**
 * AddIssueCommentCommand — spec §11.1 POST /errors/issues/{id}/comments.
 * Appends a comment activity row (type = 'comment') to the issue.
 */
export class AddIssueCommentCommand {
  constructor(
    public readonly tenantId: string,
    public readonly issueId: string,
    public readonly actorId: string | null,
    public readonly body: string,
  ) {}
}
