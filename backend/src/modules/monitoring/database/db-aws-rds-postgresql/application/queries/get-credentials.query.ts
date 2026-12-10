export class GetCredentialsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
