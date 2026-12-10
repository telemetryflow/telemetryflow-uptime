import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SubscriptionService } from "@/modules/subscription/infrastructure/services/SubscriptionService";
import {
  ITSM_CONNECTION_REPOSITORY,
  IItsmConnectionRepository,
} from "../../domain/repositories/IItsmConnectionRepository";
import {
  ITSM_SYNC_RECORD_REPOSITORY,
  IItsmSyncRecordRepository,
} from "../../domain/repositories/IItsmSyncRecordRepository";
import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";
import { ItsmSyncRecord } from "../../domain/entities/ItsmSyncRecord";
import { ItsmProvider } from "../../domain/value-objects/ItsmProvider";
import { ServiceNowClient } from "../../infrastructure/clients/ServiceNowClient";
import { JiraClient } from "../../infrastructure/clients/JiraClient";
import {
  IItsmClient,
  ItsmIncidentPayload,
} from "../../infrastructure/clients/IItsmClient";

const IRM_FEATURE = "incident_response";

export interface IncidentSyncInput {
  incidentId: string;
  organizationId: string;
  title: string;
  description: string;
  severity: string;
  status: string;
}

/**
 * ItsmSyncService — outbound half of the bi-directional ITSM sync. Fans an IRM
 * incident out to every enabled outbound connection for the org, creating a
 * ticket on first push and updating/resolving it thereafter (tracked by
 * ItsmSyncRecord). Entitlement-gated: a no-op when the org's plan lacks
 * "incident_response". All failures are isolated per-connection and recorded on
 * the sync record — never thrown back into the alert/event path.
 */
@Injectable()
export class ItsmSyncService {
  private readonly logger = new Logger(ItsmSyncService.name);
  private readonly appUrl: string;

  constructor(
    @Inject(ITSM_CONNECTION_REPOSITORY)
    private readonly connections: IItsmConnectionRepository,
    @Inject(ITSM_SYNC_RECORD_REPOSITORY)
    private readonly syncRecords: IItsmSyncRecordRepository,
    private readonly serviceNow: ServiceNowClient,
    private readonly jira: JiraClient,
    private readonly subscriptions: SubscriptionService,
    config: ConfigService,
  ) {
    this.appUrl = config.get<string>("APP_URL") || "http://localhost:5173";
  }

  private clientFor(provider: ItsmProvider): IItsmClient {
    return provider === ItsmProvider.JIRA ? this.jira : this.serviceNow;
  }

  private async entitled(organizationId: string): Promise<boolean> {
    return this.subscriptions.hasFeature(organizationId, IRM_FEATURE);
  }

  private payload(input: IncidentSyncInput): ItsmIncidentPayload {
    return {
      incidentId: input.incidentId,
      title: input.title,
      description: input.description,
      severity: input.severity,
      status: input.status,
      sourceUrl: `${this.appUrl}/irm/incidents/${input.incidentId}`,
    };
  }

  /** Push an incident to all outbound-enabled connectors (create-or-update). */
  async pushIncident(input: IncidentSyncInput): Promise<void> {
    if (!(await this.entitled(input.organizationId))) return;
    const conns = await this.connections.findOutboundEnabled(input.organizationId);
    for (const conn of conns) {
      await this.pushToConnection(conn, input);
    }
  }

  /** Update the incident on connectors where a ticket already exists. */
  async updateIncident(input: IncidentSyncInput): Promise<void> {
    if (!(await this.entitled(input.organizationId))) return;
    const records = await this.syncRecords.findByIncident(input.incidentId);
    for (const record of records) {
      const conn = await this.connections.findById(record.connectionId);
      if (!conn || !conn.allowsOutbound()) continue;
      try {
        await this.clientFor(conn.provider).updateTicket(
          conn,
          record.externalTicketId,
          this.payload(input),
        );
        record.markSynced();
        await this.syncRecords.save(record);
      } catch (error) {
        this.recordFailure(record, error, "update");
        await this.syncRecords.save(record);
      }
    }
  }

  /** Resolve the incident's external tickets across all connectors. */
  async resolveIncident(
    incidentId: string,
    organizationId: string,
    resolution = "Resolved by TelemetryFlow IRM",
  ): Promise<void> {
    if (!(await this.entitled(organizationId))) return;
    const records = await this.syncRecords.findByIncident(incidentId);
    for (const record of records) {
      const conn = await this.connections.findById(record.connectionId);
      if (!conn || !conn.allowsOutbound()) continue;
      try {
        await this.clientFor(conn.provider).resolveTicket(
          conn,
          record.externalTicketId,
          resolution,
        );
        record.markSynced();
        await this.syncRecords.save(record);
      } catch (error) {
        this.recordFailure(record, error, "resolve");
        await this.syncRecords.save(record);
      }
    }
  }

  private async pushToConnection(
    conn: ItsmConnection,
    input: IncidentSyncInput,
  ): Promise<void> {
    const existing = await this.syncRecords.findByIncidentAndConnection(
      input.incidentId,
      conn.id,
    );
    try {
      if (existing) {
        await this.clientFor(conn.provider).updateTicket(
          conn,
          existing.externalTicketId,
          this.payload(input),
        );
        existing.markSynced();
        await this.syncRecords.save(existing);
        return;
      }
      const ref = await this.clientFor(conn.provider).createTicket(
        conn,
        this.payload(input),
      );
      const record = ItsmSyncRecord.create({
        organizationId: input.organizationId,
        connectionId: conn.id,
        provider: conn.provider,
        incidentId: input.incidentId,
        externalTicketId: ref.externalTicketId,
        externalUrl: ref.externalUrl,
      });
      await this.syncRecords.save(record);
    } catch (error) {
      if (existing) {
        this.recordFailure(existing, error, "push");
        await this.syncRecords.save(existing);
      } else {
        this.logger.warn(
          `[ITSM] Push to connection ${conn.id} (${conn.provider}) failed for incident ${input.incidentId}: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
      }
    }
  }

  private recordFailure(
    record: ItsmSyncRecord,
    error: unknown,
    op: string,
  ): void {
    const msg = error instanceof Error ? error.message : "unknown error";
    this.logger.warn(
      `[ITSM] ${op} failed for ticket ${record.externalTicketId} (${record.provider}): ${msg}`,
    );
    record.markFailed(`${op}: ${msg}`);
  }
}
