export class DeleteGroupCommand {
  constructor(
    public readonly id: string,
    // Org-scope guard (from JWT): non-platform callers may only delete a group
    // in their own org — otherwise the handler throws 404 (IDOR guard).
    public readonly requesterOrgId?: string,
    public readonly isPlatformAdmin: boolean = false,
  ) {}
}
