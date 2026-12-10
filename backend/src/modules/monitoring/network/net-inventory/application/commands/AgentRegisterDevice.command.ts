export class AgentRegisterDeviceCommand {
  constructor(
    public readonly agentId: string,
    public readonly name: string,
    public readonly type: string,
    public readonly vendor: string,
    public readonly ipAddress: string,
    public readonly connectionProtocol: string,
    public readonly organizationId: string,
    public readonly model?: string,
    public readonly firmwareVersion?: string,
    public readonly serialNumber?: string,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
