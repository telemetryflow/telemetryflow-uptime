import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("network_map_traffic")
@Index(["nodeId", "timestamp"])
@Index(["organizationId"])
export class NetworkTrafficEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "node_id", type: "uuid" })
  nodeId: string;

  @Column({
    name: "cpu_usage",
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
  })
  cpuUsage: number;

  @Column({
    name: "memory_usage",
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
  })
  memoryUsage: number;

  @Column({
    name: "disk_usage",
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
  })
  diskUsage: number;

  @Column({
    name: "network_in",
    type: "decimal",
    precision: 15,
    scale: 2,
    nullable: true,
  })
  networkIn: number;

  @Column({
    name: "network_out",
    type: "decimal",
    precision: 15,
    scale: 2,
    nullable: true,
  })
  networkOut: number;

  @Column({ name: "active_connections", type: "int", nullable: true })
  activeConnections: number;

  @Column({
    name: "request_rate",
    type: "decimal",
    precision: 10,
    scale: 2,
    nullable: true,
  })
  requestRate: number;

  @Column({
    name: "error_rate",
    type: "decimal",
    precision: 5,
    scale: 2,
    nullable: true,
  })
  errorRate: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;
}
