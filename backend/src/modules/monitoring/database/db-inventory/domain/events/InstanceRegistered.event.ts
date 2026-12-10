export class InstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly type: string,
    public readonly host: string,
    public readonly port: number,
    public readonly source: 'manual' | 'agent',
  ) {}
}
