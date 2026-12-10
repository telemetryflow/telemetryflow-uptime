export class ConnectionTestCompletedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly success: boolean,
    public readonly latencyMs: number,
    public readonly error?: string,
  ) {}
}
