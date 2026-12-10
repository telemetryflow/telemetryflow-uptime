import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";

/** Normalised incident payload handed to a provider client. */
export interface ItsmIncidentPayload {
  incidentId: string;
  title: string;
  description: string;
  /** critical | warning | info */
  severity: string;
  /** open | acknowledged | resolved */
  status: string;
  /** Deep link back into TelemetryFlow. */
  sourceUrl?: string;
}

export interface ItsmTicketRef {
  /** ServiceNow sys_id or Jira issue key. */
  externalTicketId: string;
  externalUrl: string | null;
}

/**
 * Provider-agnostic ITSM client contract. Each implementation:
 *  - MUST SSRF-guard the connection.baseUrl before any outbound fetch;
 *  - MUST decrypt credentials transiently and never log them.
 */
export interface IItsmClient {
  createTicket(
    connection: ItsmConnection,
    payload: ItsmIncidentPayload,
  ): Promise<ItsmTicketRef>;

  updateTicket(
    connection: ItsmConnection,
    externalTicketId: string,
    payload: ItsmIncidentPayload,
  ): Promise<void>;

  resolveTicket(
    connection: ItsmConnection,
    externalTicketId: string,
    resolution: string,
  ): Promise<void>;
}
