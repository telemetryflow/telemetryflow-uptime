import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import * as crypto from "crypto";
import {
  ITSM_CONNECTION_REPOSITORY,
  IItsmConnectionRepository,
} from "../../domain/repositories/IItsmConnectionRepository";
import {
  ITSM_SYNC_RECORD_REPOSITORY,
  IItsmSyncRecordRepository,
} from "../../domain/repositories/IItsmSyncRecordRepository";
import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";
import { CredentialCipher } from "../../infrastructure/crypto/CredentialCipher";
import { IncidentResponseService } from "./IncidentResponse.service";

export interface InboundWebhookPayload {
  /** External ticket id (ServiceNow sys_id / Jira issue key). */
  externalTicketId: string;
  /** Provider status string (e.g. "resolved", "in_progress", "closed", "Done"). */
  state: string;
}

type MappedAction = "acknowledge" | "resolve" | "none";

const RESOLVE_STATES = /^(resolved|closed|done|complete[d]?|cancell?ed|6|7)$/i;
const ACK_STATES =
  /^(acknowledged|in[\s_-]?progress|assigned|work[\s_-]?in[\s_-]?progress|2|3)$/i;

function mapState(state: string): MappedAction {
  const s = (state ?? "").trim();
  if (RESOLVE_STATES.test(s)) return "resolve";
  if (ACK_STATES.test(s)) return "acknowledge";
  return "none";
}

/**
 * ItsmWebhookService — inbound half of the bi-directional sync. Verifies the
 * caller (constant-time shared-secret check against the connection's decrypted
 * webhook secret) BEFORE trusting any payload, maps the external ticket state to
 * an IRM lifecycle action, and applies it to the linked incident via
 * IncidentResponseService (looked up through ItsmSyncRecord).
 */
@Injectable()
export class ItsmWebhookService {
  private readonly logger = new Logger(ItsmWebhookService.name);

  constructor(
    @Inject(ITSM_CONNECTION_REPOSITORY)
    private readonly connections: IItsmConnectionRepository,
    @Inject(ITSM_SYNC_RECORD_REPOSITORY)
    private readonly syncRecords: IItsmSyncRecordRepository,
    private readonly cipher: CredentialCipher,
    private readonly incidentResponse: IncidentResponseService,
  ) {}

  async handleInbound(
    connectionId: string,
    providedSecret: string | undefined,
    payload: InboundWebhookPayload,
  ): Promise<{ action: MappedAction; incidentId: string | null }> {
    // Authenticate BEFORE revealing anything about the connection. Unknown id,
    // inbound-disabled, and wrong secret all resolve to the SAME generic 401 and
    // all reach a constant-time comparison — so a valid connectionId cannot be
    // distinguished from an invalid one (no enumeration oracle).
    const connection = this.verifyInboundAuth(
      await this.connections.findById(connectionId),
      providedSecret,
    );

    if (!payload?.externalTicketId || !payload?.state) {
      throw new BadRequestException(
        "externalTicketId and state are required",
      );
    }

    const record = await this.syncRecords.findByExternalTicket(
      connection.id,
      payload.externalTicketId,
    );
    if (!record) {
      // Unknown ticket — verified caller, but nothing linked. No-op.
      return { action: "none", incidentId: null };
    }

    const action = mapState(payload.state);
    try {
      if (action === "resolve") {
        await this.incidentResponse.resolveIncident(
          connection.organizationId,
          record.incidentId,
        );
      } else if (action === "acknowledge") {
        await this.incidentResponse.acknowledgeIncident(
          connection.organizationId,
          record.incidentId,
        );
      }
    } catch (error) {
      // Incident may already be gone/resolved — log, don't fail the callback.
      this.logger.warn(
        `Inbound ${action} for incident ${record.incidentId} could not be applied: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
    record.markSynced();
    await this.syncRecords.save(record);
    return { action, incidentId: record.incidentId };
  }

  /**
   * Authenticate an inbound callback without leaking whether the connection
   * exists. The expected secret is resolved only when the connection exists,
   * accepts inbound callbacks, and has a stored secret; on ANY precondition
   * failure a random value is substituted so the constant-time comparison still
   * runs and the SAME generic 401 is thrown. This removes both the status-code
   * oracle (404 vs 401) and the timing oracle (DB-found vs not) that previously
   * allowed connection-ID enumeration. Returns the authenticated connection.
   */
  private verifyInboundAuth(
    connection: ItsmConnection | null,
    provided: string | undefined,
  ): ItsmConnection {
    let expected: string | null = null;
    if (connection && connection.allowsInbound() && connection.webhookSecretRef) {
      try {
        expected = this.cipher.decryptString(
          JSON.parse(connection.webhookSecretRef),
        );
      } catch {
        expected = null;
      }
    }

    // Pad both sides to equal length so timingSafeEqual never short-circuits on a
    // length mismatch. A random dummy stands in whenever `expected` is unresolved.
    const providedBuf = Buffer.from(provided ?? "");
    const expectedBuf = Buffer.from(
      expected ?? crypto.randomBytes(Math.max(providedBuf.length, 32)).toString("hex"),
    );
    const length = Math.max(providedBuf.length, expectedBuf.length, 1);
    const providedPadded = Buffer.alloc(length);
    const expectedPadded = Buffer.alloc(length);
    providedBuf.copy(providedPadded);
    expectedBuf.copy(expectedPadded);
    const matches = crypto.timingSafeEqual(expectedPadded, providedPadded);

    if (expected === null || provided === undefined || !matches) {
      throw new UnauthorizedException("Invalid connection or webhook secret");
    }
    return connection!;
  }
}
