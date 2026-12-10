import { ItsmSyncRecord } from "../entities/ItsmSyncRecord";

export const ITSM_SYNC_RECORD_REPOSITORY = Symbol("ITSM_SYNC_RECORD_REPOSITORY");

export interface IItsmSyncRecordRepository {
  findById(id: string): Promise<ItsmSyncRecord | null>;
  /** The link for a given incident + connection (dedup anchor for outbound push). */
  findByIncidentAndConnection(
    incidentId: string,
    connectionId: string,
  ): Promise<ItsmSyncRecord | null>;
  /** All links for an incident (used to fan out updates/resolution). */
  findByIncident(incidentId: string): Promise<ItsmSyncRecord[]>;
  /** Reverse lookup for inbound webhooks: external ticket → link. */
  findByExternalTicket(
    connectionId: string,
    externalTicketId: string,
  ): Promise<ItsmSyncRecord | null>;
  save(record: ItsmSyncRecord): Promise<void>;
}
