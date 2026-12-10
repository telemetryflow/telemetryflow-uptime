import { ValueObject } from "@/shared/domain/base/ValueObject";

export enum ClusterStatusEnum {
  CONNECTED = "connected",
  DISCONNECTED = "disconnected",
  UNKNOWN = "unknown",
  ERROR = "error",
}

export enum NodeStatusEnum {
  READY = "Ready",
  NOT_READY = "NotReady",
  UNKNOWN = "Unknown",
}

export enum PodPhaseEnum {
  PENDING = "Pending",
  RUNNING = "Running",
  SUCCEEDED = "Succeeded",
  FAILED = "Failed",
  UNKNOWN = "Unknown",
}

export enum NamespaceStatusEnum {
  ACTIVE = "Active",
  TERMINATING = "Terminating",
}

export class ClusterStatus extends ValueObject<ClusterStatusEnum> {
  private constructor(value: ClusterStatusEnum) {
    super(value);
  }

  static create(status: string): ClusterStatus {
    const enumValue = Object.values(ClusterStatusEnum).find(
      (v) => v === status,
    );
    return new ClusterStatus(enumValue || ClusterStatusEnum.UNKNOWN);
  }

  static fromEnum(status: ClusterStatusEnum): ClusterStatus {
    return new ClusterStatus(status);
  }

  toString(): string {
    return this.props;
  }

  isConnected(): boolean {
    return this.props === ClusterStatusEnum.CONNECTED;
  }

  protected validate(): void {}
}

export class NodeStatus extends ValueObject<NodeStatusEnum> {
  private constructor(value: NodeStatusEnum) {
    super(value);
  }

  static create(status: string): NodeStatus {
    const enumValue = Object.values(NodeStatusEnum).find((v) => v === status);
    return new NodeStatus(enumValue || NodeStatusEnum.UNKNOWN);
  }

  static fromEnum(status: NodeStatusEnum): NodeStatus {
    return new NodeStatus(status);
  }

  toString(): string {
    return this.props;
  }

  isReady(): boolean {
    return this.props === NodeStatusEnum.READY;
  }

  protected validate(): void {}
}

export class PodPhase extends ValueObject<PodPhaseEnum> {
  private constructor(value: PodPhaseEnum) {
    super(value);
  }

  static create(phase: string): PodPhase {
    const enumValue = Object.values(PodPhaseEnum).find((v) => v === phase);
    return new PodPhase(enumValue || PodPhaseEnum.UNKNOWN);
  }

  static fromEnum(phase: PodPhaseEnum): PodPhase {
    return new PodPhase(phase);
  }

  toString(): string {
    return this.props;
  }

  isRunning(): boolean {
    return this.props === PodPhaseEnum.RUNNING;
  }

  isSucceeded(): boolean {
    return this.props === PodPhaseEnum.SUCCEEDED;
  }

  isFailed(): boolean {
    return this.props === PodPhaseEnum.FAILED;
  }

  protected validate(): void {}
}
