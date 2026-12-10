export class UpdateDeviceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly partial: {
      name?: string;
      displayName?: string;
      vendor?: string;
      model?: string;
      firmwareVersion?: string;
      serialNumber?: string;
      ipAddress?: string;
      managementIp?: string;
      hostname?: string;
      connectionProtocol?: string;
      port?: number;
      location?: string;
      site?: string;
      rack?: string;
      environment?: string;
      provider?: string;
      region?: string;
      connectionConfig?: Record<string, unknown>;
      collectionConfig?: Record<string, unknown>;
      agentId?: string;
    },
  ) {}
}
