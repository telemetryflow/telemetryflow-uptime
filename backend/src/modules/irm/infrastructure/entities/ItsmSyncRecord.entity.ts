import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

/** Link row between an IRM incident and an external ITSM ticket. */
@Entity("irm_itsm_sync_records")
@Index("IDX_irm_itsm_sync_incident", ["incidentId"])
@Index("IDX_irm_itsm_sync_org", ["organizationId"])
@Index("UQ_irm_itsm_sync_conn_incident", ["connectionId", "incidentId"], {
  unique: true,
  where: "deleted_at IS NULL",
})
@Index("IDX_irm_itsm_sync_conn_external", ["connectionId", "externalTicketId"])
export class ItsmSyncRecordEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "connection_id", type: "uuid" })
  connectionId: string;

  /** servicenow | jira */
  @Column({ length: 32 })
  provider: string;

  @Column({ name: "incident_id", type: "uuid" })
  incidentId: string;

  @Column({ name: "external_ticket_id", length: 256 })
  externalTicketId: string;

  @Column({ name: "external_url", length: 1024, nullable: true })
  externalUrl: string | null;

  /** pending | synced | failed */
  @Column({ name: "sync_state", length: 20, default: "synced" })
  syncState: string;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError: string | null;

  @Column({ name: "last_synced_at", type: "timestamptz", nullable: true })
  lastSyncedAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
