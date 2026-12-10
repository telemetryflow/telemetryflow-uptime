import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { ItsmWebhookService } from "../../application/services/ItsmWebhookService";
import { ItsmInboundWebhookRequest } from "../dto/ItsmConnection.request";
import { Public } from "@/shared/security/route-security";

/** Header carrying the per-connection shared secret configured on the connector. */
const WEBHOOK_SECRET_HEADER = "x-tfo-itsm-secret";

/**
 * Inbound ITSM callbacks (ServiceNow / Jira → TelemetryFlow). Called by the
 * EXTERNAL system, so there is NO JWT here — the request is authenticated by the
 * per-connection shared secret (constant-time compared inside ItsmWebhookService)
 * BEFORE any payload is trusted. A verified callback maps the external ticket
 * state onto the linked IRM incident (acknowledge / resolve). The organization is
 * derived from the connection record, never from the payload.
 */
@ApiTags("irm-itsm")
@Controller("irm/itsm/webhooks")
export class ItsmWebhookController {
  constructor(private readonly webhookService: ItsmWebhookService) {}

  @Public("third-party webhook; handler verifies the sender")
  @Post(":connectionId")
  @HttpCode(200)
  @ApiOperation({
    summary:
      "Receive an ITSM status callback (verified by the connection shared secret)",
  })
  @ApiResponse({ status: 200, description: "Callback accepted" })
  @ApiResponse({ status: 401, description: "Missing/invalid webhook secret" })
  async receive(
    @Param("connectionId") connectionId: string,
    @Headers(WEBHOOK_SECRET_HEADER) secret: string | undefined,
    @Body() body: ItsmInboundWebhookRequest,
  ) {
    const result = await this.webhookService.handleInbound(connectionId, secret, {
      externalTicketId: body.externalTicketId,
      state: body.state,
    });
    return { success: true, ...result };
  }
}
