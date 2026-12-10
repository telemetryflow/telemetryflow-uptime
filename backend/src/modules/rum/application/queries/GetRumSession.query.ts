export class GetRumSessionQuery {
  constructor(
    public readonly organizationId: string,
    public readonly sessionId: string,
  ) {}
}
