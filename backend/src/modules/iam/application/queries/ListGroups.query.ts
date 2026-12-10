export class ListGroupsQuery {
  constructor(
    // Non-platform callers see only their own org's groups. Platform admins
    // (isPlatformAdmin=true) see all. A non-platform caller with an undefined
    // organizationId sees nothing (fail-closed).
    public readonly organizationId?: string,
    public readonly isPlatformAdmin: boolean = false,
  ) {}
}
