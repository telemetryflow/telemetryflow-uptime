import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export interface NetworkHop {
  id: string;
  index: number;
  type: "source" | "intermediate" | "destination";
  label: string;
  ipAddress: string;
  hostname: string;
  rtt: number;
  packetLoss: number;
  ttl: number;
  status: "reachable" | "unreachable" | "timeout" | "failed" | "unknown";
  tags: Record<string, string>;
}

export interface PathTimepoint {
  timestamp: number;
  latency: number;
  reachable: boolean;
}

@Entity("network_map_paths")
@Index(["organizationId"])
@Index(["organizationId", "sourceIp", "destinationIp"])
@Index(["sourceNodeId"])
@Index(["destinationNodeId"])
export class NetworkPathEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "source_node_id", type: "uuid", nullable: true })
  sourceNodeId: string;

  @Column({ name: "destination_node_id", type: "uuid", nullable: true })
  destinationNodeId: string;

  @Column({ name: "source_label", length: 255 })
  sourceLabel: string;

  @Column({ name: "destination_label", length: 255 })
  destinationLabel: string;

  @Column({ name: "source_ip", length: 45, nullable: true })
  sourceIp: string;

  @Column({ name: "destination_ip", length: 45, nullable: true })
  destinationIp: string;

  @Column({ type: "jsonb", default: "[]" })
  hops: NetworkHop[];

  @Column({
    name: "latency_min",
    type: "decimal",
    precision: 10,
    scale: 2,
    default: 0,
  })
  latencyMin: number;

  @Column({
    name: "latency_max",
    type: "decimal",
    precision: 10,
    scale: 2,
    default: 0,
  })
  latencyMax: number;

  @Column({
    name: "latency_avg",
    type: "decimal",
    precision: 10,
    scale: 2,
    default: 0,
  })
  latencyAvg: number;

  @Column({
    name: "packet_loss_pct",
    type: "decimal",
    precision: 5,
    scale: 2,
    default: 0,
  })
  packetLossPct: number;

  @Column({ type: "jsonb", default: "[]" })
  timeline: PathTimepoint[];

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive: boolean;

  @Column({ name: "last_checked_at", type: "timestamptz", nullable: true })
  lastCheckedAt: Date;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;
}
