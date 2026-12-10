import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { ServiceType, ServiceStatus } from "../../../domain/aggregates/Service";

@Entity("service_map_services")
@Index(["organizationId"])
@Index(["organizationId", "status"])
@Index(["type"])
@Index(["namespace"])
@Index(["environment"])
export class ServiceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ type: "enum", enum: ServiceType })
  type: ServiceType;

  @Column({ type: "enum", enum: ServiceStatus, default: ServiceStatus.UNKNOWN })
  status: ServiceStatus;

  @Column({ length: 100, nullable: true })
  version: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({ type: "text", nullable: true })
  endpoint: string;

  @Column({ length: 255, nullable: true })
  namespace: string;

  @Column({ length: 100, nullable: true })
  environment: string;

  @Column({ type: "jsonb", default: "[]" })
  tags: string[];

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}
