import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { TsdbInstanceEntity } from "./TsdbInstance.entity";

@Entity("tsdb_job_snapshots")
export class TsdbJobSnapshotEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "instance_id" })
  instanceId: string;

  @Column({ name: "job_id" })
  jobId: number;

  @Column({ name: "application_name", length: 255 })
  applicationName: string;

  @Column({ name: "schedule_interval", length: 100, nullable: true })
  scheduleInterval: string;

  @Column({ name: "max_runtime", length: 100, nullable: true })
  maxRuntime: string;

  @Column({
    name: "last_run_status",
    type: "enum",
    enum: ["successful", "running", "failed", "scheduled", "cancelled"],
    default: "scheduled",
  })
  lastRunStatus: string;

  @Column({ name: "last_run_started_at", type: "timestamptz", nullable: true })
  lastRunStartedAt: Date;

  @Column({ name: "last_run_finished_at", type: "timestamptz", nullable: true })
  lastRunFinishedAt: Date;

  @Column({ name: "last_successful_run", type: "timestamptz", nullable: true })
  lastSuccessfulRun: Date;

  @Column({ name: "total_runs", default: 0 })
  totalRuns: number;

  @Column({ name: "total_failures", default: 0 })
  totalFailures: number;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @ManyToOne(() => TsdbInstanceEntity, (i) => i.jobSnapshots, { onDelete: "CASCADE" })
  @JoinColumn({ name: "instance_id" })
  instance: TsdbInstanceEntity;
}
