import { Entity, PrimaryColumn, Column, Index } from "typeorm";

/**
 * error_issue_fingerprints — maps a fingerprint to its owning issue (spec §6.3).
 * Merge/unmerge rewrites this mapping instead of rewriting past events; queries
 * join through it. Composite PK (project_id, fingerprint).
 */
@Entity("error_issue_fingerprints")
@Index(["issueId"])
export class ErrorIssueFingerprintEntity {
  @PrimaryColumn({ name: "project_id", type: "uuid" })
  projectId: string;

  @PrimaryColumn({ type: "char", length: 40 })
  fingerprint: string;

  @Column({ name: "tenant_id", type: "uuid" })
  tenantId: string;

  @Column({ name: "fingerprint_version", type: "smallint" })
  fingerprintVersion: number;

  @Column({ name: "issue_id", type: "uuid" })
  issueId: string;
}
