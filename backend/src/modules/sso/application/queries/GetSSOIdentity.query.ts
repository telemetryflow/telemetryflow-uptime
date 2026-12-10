export class GetSSOIdentityQuery {
  constructor(
    public readonly provider: string,
    public readonly externalId: string,
  ) {}
}
