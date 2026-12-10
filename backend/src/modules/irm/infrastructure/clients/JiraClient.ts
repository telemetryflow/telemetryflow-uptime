import { Injectable, Logger } from "@nestjs/common";
import { assertPublicUrl } from "@/shared/ssrf-guard";
import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";
import { CredentialCipher } from "../crypto/CredentialCipher";
import {
  IItsmClient,
  ItsmIncidentPayload,
  ItsmTicketRef,
} from "./IItsmClient";

interface JiraCredentials {
  /** Atlassian account email. */
  email: string;
  /** Atlassian API token. */
  apiToken: string;
}

/** ADF (Atlassian Document Format) paragraph wrapper for a plain string. */
function adf(text: string): Record<string, unknown> {
  return {
    type: "doc",
    version: 1,
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text }],
      },
    ],
  };
}

/**
 * Jira Cloud REST v3 client (`/rest/api/3/issue`). Basic auth with
 * email:apiToken. SSRF-guards the base URL on every call. Resolution uses the
 * issue transitions endpoint (best-effort — the target transition id is looked
 * up dynamically).
 */
@Injectable()
export class JiraClient implements IItsmClient {
  private readonly logger = new Logger(JiraClient.name);

  constructor(private readonly cipher: CredentialCipher) {}

  private async endpoint(connection: ItsmConnection, path: string): Promise<string> {
    const url = `${connection.baseUrl}${path}`;
    await assertPublicUrl(url);
    return url;
  }

  private authHeader(connection: ItsmConnection): string {
    const creds = this.cipher.decrypt<JiraCredentials>(
      JSON.parse(connection.credentialRef),
    );
    const token = Buffer.from(`${creds.email}:${creds.apiToken}`).toString(
      "base64",
    );
    return `Basic ${token}`;
  }

  async createTicket(
    connection: ItsmConnection,
    payload: ItsmIncidentPayload,
  ): Promise<ItsmTicketRef> {
    const projectKey = connection.projectKey;
    if (!projectKey) {
      throw new Error("Jira connection is missing projectKey");
    }
    const issueType =
      (connection.metadata?.issueType as string | undefined) || "Bug";
    const url = await this.endpoint(connection, "/rest/api/3/issue");
    const body = {
      fields: {
        project: { key: projectKey },
        summary: payload.title,
        description: adf(
          `${payload.description}${payload.sourceUrl ? `\n\nSource: ${payload.sourceUrl}` : ""}\n\nTelemetryFlow incident: ${payload.incidentId}`,
        ),
        issuetype: { name: issueType },
        labels: ["telemetryflow", `severity-${payload.severity}`],
      },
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
        `Jira createTicket failed: ${res.status} ${await this.safeText(res)}`,
      );
    }
    const json = (await res.json()) as { key?: string };
    if (!json.key) {
      throw new Error("Jira createTicket: missing issue key in response");
    }
    const externalUrl = `${connection.baseUrl}/browse/${json.key}`;
    this.logger.log(
      `[JIRA] Created issue ${json.key} for IRM incident ${payload.incidentId}`,
    );
    return { externalTicketId: json.key, externalUrl };
  }

  async updateTicket(
    connection: ItsmConnection,
    externalTicketId: string,
    payload: ItsmIncidentPayload,
  ): Promise<void> {
    // Add a comment reflecting the escalation/annotation (non-destructive update).
    const url = await this.endpoint(
      connection,
      `/rest/api/3/issue/${encodeURIComponent(externalTicketId)}/comment`,
    );
    const res = await fetch(url, {
      method: "POST",
      redirect: "manual", // SSRF: do not follow redirects to internal hosts
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: this.authHeader(connection),
      },
      body: JSON.stringify({
        body: adf(
          `TelemetryFlow update: ${payload.title} (severity=${payload.severity}, status=${payload.status})`,
        ),
      }),
    });
    if (!res.ok) {
      throw new Error(
        `Jira updateTicket failed: ${res.status} ${await this.safeText(res)}`,
      );
    }
  }

  async resolveTicket(
    connection: ItsmConnection,
    externalTicketId: string,
    resolution: string,
  ): Promise<void> {
    // Find a transition that resolves/closes the issue, then apply it.
    const transitionsUrl = await this.endpoint(
      connection,
      `/rest/api/3/issue/${encodeURIComponent(externalTicketId)}/transitions`,
    );
    const listRes = await fetch(transitionsUrl, {
      method: "GET",
      redirect: "manual", // SSRF: do not follow redirects to internal hosts
      headers: {
        Accept: "application/json",
        Authorization: this.authHeader(connection),
      },
    });
    if (!listRes.ok) {
      throw new Error(
        `Jira resolveTicket (list transitions) failed: ${listRes.status} ${await this.safeText(listRes)}`,
      );
    }
    const data = (await listRes.json()) as {
      transitions?: Array<{ id: string; name: string }>;
    };
    const target = (data.transitions ?? []).find((t) =>
      /done|resolve|close/i.test(t.name),
    );
    if (!target) {
      this.logger.warn(
        `[JIRA] No resolve/close transition available for ${externalTicketId}`,
      );
      return;
    }
    const applyRes = await fetch(transitionsUrl, {
      method: "POST",
      redirect: "manual", // SSRF: do not follow redirects to internal hosts
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: this.authHeader(connection),
      },
      body: JSON.stringify({
        transition: { id: target.id },
        update: {
          comment: [
            { add: { body: adf(resolution || "Resolved by TelemetryFlow IRM") } },
          ],
        },
      }),
    });
    if (!applyRes.ok) {
      throw new Error(
        `Jira resolveTicket (apply transition) failed: ${applyRes.status} ${await this.safeText(applyRes)}`,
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
