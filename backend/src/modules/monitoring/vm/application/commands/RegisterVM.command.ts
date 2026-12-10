export class RegisterVMCommand {
  constructor(
    public readonly name: string,
    public readonly organizationId: string,
    public readonly provider: string,
    public readonly osType: string,
    public readonly displayName?: string,
    public readonly hostname?: string,
    public readonly ipAddresses?: string[],
    public readonly instanceType?: string,
    public readonly region?: string,
    public readonly zone?: string,
    public readonly osName?: string,
    public readonly osVersion?: string,
    public readonly cpuCores?: number,
    public readonly memoryGb?: number,
    public readonly diskGb?: number,
    public readonly agentId?: string,
    public readonly labels?: Record<string, string>,
    public readonly tags?: Record<string, string>,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
  ) {}
}
