import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  Unique,
} from "typeorm";

/**
 * error_releases — a service.version release for a project (spec §6.3). Used for
 * regression comparison and the Releases page.
 */
@Entity("error_releases")
@Unique(["projectId", "version"])
@Index(["projectId"])
export class ErrorReleaseEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "project_id", type: "uuid" })
  projectId: string;

  @Column({ type: "text" })
  version: string;

  @Column({ name: "commit_sha", type: "text", nullable: true })
  commitSha: string | null;

  @Column({ name: "deployed_at", type: "timestamptz", nullable: true })
  deployedAt: Date | null;

  @Column({ name: "first_event_at", type: "timestamptz", nullable: true })
  firstEventAt: Date | null;
}
