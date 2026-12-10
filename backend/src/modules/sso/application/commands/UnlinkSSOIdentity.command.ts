export class UnlinkSSOIdentityCommand {
  constructor(
    public readonly identityId: string,
    public readonly userId: string,
  ) {}
}
