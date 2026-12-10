import { ValueObject } from '@/shared/domain/base/ValueObject';
import { v4 as uuidv4 } from 'uuid';

// VMId
export class VMId extends ValueObject<string> {
  private constructor(value: string) { super(value); }
  static generate(): VMId { return new VMId(uuidv4()); }
  static fromString(id: string): VMId { return new VMId(id); }
  toString(): string { return this.props; }
  protected validate(): void {}
}

// VMProvider
export enum VMProviderEnum {
  AWS = 'aws',
  GCP = 'gcp',
  AZURE = 'azure',
  VMWARE = 'vmware',
  PROXMOX = 'proxmox',
  BARE_METAL = 'bare-metal',
  // Kubernetes distributions (detected via host filesystem / env vars)
  RANCHER = 'rancher',
  K3S = 'k3s',
  OTHER = 'other',
}

// VMStatus
export enum VMStatusEnum {
  RUNNING = 'running',
  STOPPED = 'stopped',
  TERMINATED = 'terminated',
  UNKNOWN = 'unknown',
}

// OSType
export enum OSTypeEnum {
  LINUX = 'linux',
  WINDOWS = 'windows',
  OTHER = 'other',
}
