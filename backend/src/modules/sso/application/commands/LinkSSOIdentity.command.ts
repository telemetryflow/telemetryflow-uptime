export class LinkSSOIdentityCommand {
  constructor(
    public readonly userId: string,
    public readonly provider: string,
    public readonly externalId: string,
    public readonly email: string,
    public readonly displayName?: string | null,
  ) {}
}
