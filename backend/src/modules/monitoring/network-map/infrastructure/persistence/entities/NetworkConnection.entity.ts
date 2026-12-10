import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import {
  ConnectionType,
  ConnectionStatus,
} from "../../../domain/aggregates/NetworkConnection";

@Entity("network_map_connections")
@Index(["sourceNodeId"])
@Index(["targetNodeId"])
@Index(["organizationId"])
@Index(["status"])
export class NetworkConnectionEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "source_node_id", type: "uuid" })
  sourceNodeId: string;

  @Column({ name: "target_node_id", type: "uuid" })
  targetNodeId: string;

  @Column({ type: "enum", enum: ConnectionType })
  type: ConnectionType;

  @Column({
    type: "enum",
    enum: ConnectionStatus,
    default: ConnectionStatus.ESTABLISHED,
  })
  status: ConnectionStatus;

  @Column({ name: "source_port", type: "int", nullable: true })
  sourcePort: number;

  @Column({ name: "target_port", type: "int", nullable: true })
  targetPort: number;

  @Column({ length: 50, nullable: true })
  protocol: string;

  @Column({ type: "decimal", precision: 15, scale: 2, nullable: true })
  bandwidth: number;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true })
  latency: number;

  @Column({
    name: "packet_loss",
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
  })
  packetLoss: number;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}
