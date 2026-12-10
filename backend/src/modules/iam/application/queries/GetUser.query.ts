export class GetUserQuery {
  constructor(
    public readonly userId: string,
    /** Caller's organization — used to enforce org-scoping (IDOR guard). */
    public readonly organizationId?: string,
    /** Super-admin bypass for cross-org user lookup. */
    public readonly isSuperAdmin?: boolean,
  ) {}
}
