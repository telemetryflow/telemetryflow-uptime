export class CreateGroupCommand {
  constructor(
    public readonly name: string,
    public readonly description: string,
    // Effective org for the new group. The controller resolves this from the
    // JWT for non-platform callers (body value ignored) so a group can never be
    // planted in a foreign org (mass-assignment guard).
    public readonly organizationId?: string,
  ) {}
}
