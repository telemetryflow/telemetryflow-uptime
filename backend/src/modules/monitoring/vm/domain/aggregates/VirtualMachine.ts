import { AggregateRoot } from '@/shared/domain/base/AggregateRoot';
import { VMId, VMProviderEnum, VMStatusEnum, OSTypeEnum } from '../value-objects';

export interface VirtualMachineProps {
  id: VMId;
  name: string;
  displayName?: string;
  hostname?: string;
  ipAddresses: string[];
  provider: VMProviderEnum;
  instanceType?: string;
  region?: string;
  zone?: string;
  status: VMStatusEnum;
  osType: OSTypeEnum;
  osName?: string;
  osVersion?: string;
  cpuCores?: number;
  memoryGb?: number;
  diskGb?: number;
  agentId?: string;
  labels: Record<string, string>;
  tags: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  lastSeen?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class VirtualMachine extends AggregateRoot<VMId> {
  private props: VirtualMachineProps;

  private constructor(props: VirtualMachineProps) {
    super();
    this._id = props.id;
    this.props = props;
  }

  static create(props: Omit<VirtualMachineProps, 'id' | 'createdAt' | 'updatedAt' | 'status'> & { provider: string; osType: string }): VirtualMachine {
    const id = VMId.generate();
    const now = new Date();
    return new VirtualMachine({
      ...props,
      id,
      provider: props.provider as VMProviderEnum,
      osType: props.osType as OSTypeEnum,
      status: VMStatusEnum.UNKNOWN,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: Omit<VirtualMachineProps, 'id'> & { id: string }): VirtualMachine {
    return new VirtualMachine({
      ...props,
      id: VMId.fromString(props.id),
    });
  }

  getId(): VMId { return this._id; }
  getName(): string { return this.props.name; }
  getDisplayName(): string | undefined { return this.props.displayName; }
  getHostname(): string | undefined { return this.props.hostname; }
  getIpAddresses(): string[] { return [...this.props.ipAddresses]; }
  getProvider(): VMProviderEnum { return this.props.provider; }
  getStatus(): VMStatusEnum { return this.props.status; }
  getOsType(): OSTypeEnum { return this.props.osType; }
  getLabels(): Record<string, string> { return { ...this.props.labels }; }
  getTags(): Record<string, string> { return { ...this.props.tags }; }
  getOrganizationId(): string { return this.props.organizationId; }
  getWorkspaceId(): string | undefined { return this.props.workspaceId; }
  getTenantId(): string | undefined { return this.props.tenantId; }
  getLastSeen(): Date | undefined { return this.props.lastSeen; }
  getCreatedAt(): Date { return this.props.createdAt; }
  getUpdatedAt(): Date { return this.props.updatedAt; }
  getDeletedAt(): Date | undefined { return this.props.deletedAt; }
  getCpuCores(): number | undefined { return this.props.cpuCores; }
  getMemoryGb(): number | undefined { return this.props.memoryGb; }
  getDiskGb(): number | undefined { return this.props.diskGb; }
  getAgentId(): string | undefined { return this.props.agentId; }
  getInstanceType(): string | undefined { return this.props.instanceType; }
  getRegion(): string | undefined { return this.props.region; }
  getZone(): string | undefined { return this.props.zone; }
  getOsName(): string | undefined { return this.props.osName; }
  getOsVersion(): string | undefined { return this.props.osVersion; }

  update(updates: Partial<VirtualMachineProps>): void {
    Object.assign(this.props, updates, { updatedAt: new Date() });
  }

  recordHeartbeat(): void {
    this.props.lastSeen = new Date();
    this.props.status = VMStatusEnum.RUNNING;
    this.props.updatedAt = new Date();
  }

  delete(): void {
    this.props.deletedAt = new Date();
    this.props.updatedAt = new Date();
  }
}
