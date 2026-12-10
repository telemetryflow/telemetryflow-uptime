export class TestReachabilityCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class TestReachabilityAdHocCommand {
  constructor(
    public readonly ipAddress: string,
    public readonly connectionProtocol: string,
    public readonly port?: number,
    public readonly credentials?: Record<string, unknown>,
  ) {}
}
