import { Injectable, Logger } from "@nestjs/common";
import { assertPublicUrl } from "@/shared/ssrf-guard";
import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";
import { CredentialCipher } from "../crypto/CredentialCipher";
import {
  IItsmClient,
  ItsmIncidentPayload,
  ItsmTicketRef,
} from "./IItsmClient";

interface ServiceNowCredentials {
  username: string;
  password: string;
}

/** critical|warning|info → ServiceNow impact/urgency (1 high … 3 low). */
function toServiceNowUrgency(severity: string): string {
  switch (severity) {
    case "critical":
      return "1";
    case "warning":
      return "2";
    default:
      return "3";
  }
}

/**
 * ServiceNow Table API client (`/api/now/table/incident`). Basic-auth against the
 * org-configured instance. SSRF-guards the base URL on every call so a connection
 * cannot be pointed at internal/link-local/metadata hosts.
 */
@Injectable()
export class ServiceNowClient implements IItsmClient {
  private readonly logger = new Logger(ServiceNowClient.name);

  constructor(private readonly cipher: CredentialCipher) {}

  private async endpoint(connection: ItsmConnection, path: string): Promise<string> {
    const url = `${connection.baseUrl}${path}`;
    // Throws if the URL resolves to a private/internal/link-local address.
    await assertPublicUrl(url);
    return url;
  }

  private authHeader(connection: ItsmConnection): string {
    const creds = this.cipher.decrypt<ServiceNowCredentials>(
      JSON.parse(connection.credentialRef),
    );
    const token = Buffer.from(`${creds.username}:${creds.password}`).toString(
      "base64",
    );
    return `Basic ${token}`;
  }

  async createTicket(
    connection: ItsmConnection,
    payload: ItsmIncidentPayload,
  ): Promise<ItsmTicketRef> {
    const url = await this.endpoint(connection, "/api/now/table/incident");
    const body = {
      short_description: payload.title,
      description: `${payload.description}${payload.sourceUrl ? `\n\nSource: ${payload.sourceUrl}` : ""}`,
      urgency: toServiceNowUrgency(payload.severity),
      impact: toServiceNowUrgency(payload.severity),
      // Correlate back so we can find the ticket for inbound callbacks.
      correlation_id: payload.incidentId,
      correlation_display: "TelemetryFlow IRM",
    };
    const res = await fetch(url, {
      method: "POST",
      redirect: "manual", // SSRF: do not follow redirects to internal hosts
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: this.authHeader(connection),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(
        `ServiceNow createTicket failed: ${res.status} ${await this.safeText(res)}`,
      );
    }
    const json = (await res.json()) as { result?: { sys_id?: string; number?: string } };
    const sysId = json.result?.sys_id;
    if (!sysId) {
      throw new Error("ServiceNow createTicket: missing sys_id in response");
    }
    const externalUrl = `${connection.baseUrl}/nav_to.do?uri=incident.do?sys_id=${sysId}`;
    this.logger.log(
      `[SERVICENOW] Created incident ${json.result?.number ?? sysId} for IRM incident ${payload.incidentId}`,
    );
    return { externalTicketId: sysId, externalUrl };
  }

  async updateTicket(
    connection: ItsmConnection,
    externalTicketId: string,
    payload: ItsmIncidentPayload,
  ): Promise<void> {
    const url = await this.endpoint(
      connection,
      `/api/now/table/incident/${encodeURIComponent(externalTicketId)}`,
    );
    const res = await fetch(url, {
      method: "PATCH",
      redirect: "manual", // SSRF: do not follow redirects to internal hosts
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: this.authHeader(connection),
      },
      body: JSON.stringify({
        urgency: toServiceNowUrgency(payload.severity),
        impact: toServiceNowUrgency(payload.severity),
        work_notes: `TelemetryFlow update: ${payload.title} (severity=${payload.severity}, status=${payload.status})`,
      }),
    });
    if (!res.ok) {
      throw new Error(
        `ServiceNow updateTicket failed: ${res.status} ${await this.safeText(res)}`,
      );
    }
  }

  async resolveTicket(
    connection: ItsmConnection,
    externalTicketId: string,
    resolution: string,
  ): Promise<void> {
    const url = await this.endpoint(
      connection,
      `/api/now/table/incident/${encodeURIComponent(externalTicketId)}`,
    );
    const res = await fetch(url, {
      method: "PATCH",
      redirect: "manual", // SSRF: do not follow redirects to internal hosts
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: this.authHeader(connection),
      },
      body: JSON.stringify({
        state: "6", // Resolved
        close_code: "Resolved by caller",
        close_notes: resolution || "Resolved by TelemetryFlow IRM",
      }),
    });
    if (!res.ok) {
      throw new Error(
        `ServiceNow resolveTicket failed: ${res.status} ${await this.safeText(res)}`,
      );
    }
  }

  private async safeText(res: Response): Promise<string> {
    try {
      return (await res.text()).slice(0, 500);
    } catch {
      return "";
    }
  }
}
