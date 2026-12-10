export class GetGroupQuery {
  constructor(
    public readonly id: string,
    // Org-scope guard: the caller's organization (from the JWT) and whether the
    // caller is a platform-level admin. A non-platform caller may only read a
    // group in their own org — otherwise the handler throws 404 (IDOR guard).
    public readonly requesterOrgId?: string,
    public readonly isPlatformAdmin: boolean = false,
  ) {}
}
