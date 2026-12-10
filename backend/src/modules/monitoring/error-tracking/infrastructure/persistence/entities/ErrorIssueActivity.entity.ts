import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

/**
 * error_issue_activity — audit trail of issue changes (spec §6.3): state_change,
 * assign, comment, merge, unmerge, link. One row per user/processor action.
 */
@Entity("error_issue_activity")
@Index(["issueId", "createdAt"])
export class ErrorIssueActivityEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "issue_id", type: "uuid" })
  issueId: string;

  @Column({ type: "text" })
  type: string;

  @Column({ name: "actor_id", type: "uuid", nullable: true })
  actorId: string | null;

  @Column({ type: "jsonb", default: () => "'{}'" })
  data: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
