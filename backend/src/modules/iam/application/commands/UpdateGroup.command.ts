export class UpdateGroupCommand {
  constructor(
    public readonly id: string,
    public readonly name?: string,
    public readonly description?: string,
    // Org-scope guard (from JWT): non-platform callers may only mutate a group
    // in their own org — otherwise the handler throws 404 (IDOR guard).
    public readonly requesterOrgId?: string,
    public readonly isPlatformAdmin: boolean = false,
  ) {}
}
