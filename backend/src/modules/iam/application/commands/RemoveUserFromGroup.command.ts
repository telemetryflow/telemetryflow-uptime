export class RemoveUserFromGroupCommand {
  constructor(
    public readonly groupId: string,
    public readonly userId: string,
    // Org-scope guard (from JWT): non-platform callers may only modify a group
    // in their own org — otherwise the handler throws 404 (IDOR guard).
    public readonly requesterOrgId?: string,
    public readonly isPlatformAdmin: boolean = false,
  ) {}
}
