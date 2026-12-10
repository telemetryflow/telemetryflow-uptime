import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { AgentEntity } from "./Agent.entity";

@Entity("agent_health_checks")
@Index(["agentId", "checkedAt"])
@Index(["status", "checkedAt"])
export class AgentHealthCheckEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "agent_id" })
  agentId: string;

  @ManyToOne(() => AgentEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "agent_id" })
  agent: AgentEntity;

  @Column({ type: "varchar", length: 20 })
  status: string;

  @Column({ type: "integer", nullable: true, name: "response_time_ms" })
  responseTimeMs: number;

  @Column({ type: "text", nullable: true, name: "error_message" })
  errorMessage: string;

  @Column({ type: "jsonb", default: {} })
  metrics: Record<string, unknown>;

  @CreateDateColumn({ type: "timestamp", name: "checked_at" })
  checkedAt: Date;
}
