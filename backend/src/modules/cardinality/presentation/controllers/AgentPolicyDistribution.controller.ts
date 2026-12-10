import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiSecurity,
} from "@nestjs/swagger";
import { Request } from "express";
import { QueryBus } from "@nestjs/cqrs";
import { TfoApiKeyGuard } from "@/modules/monitoring/agent/presentation/guards/TfoApiKey.guard";
import { GetDistributedPoliciesQuery } from "../../application/queries/CardinalityGovernanceQueries";
import { DistributionQueryDto } from "../dto/CardinalityGovernance.dto";
import { DistributedPolicyResponse } from "../dto/CardinalityGovernance.response";

/** Request shape after TfoApiKeyGuard attaches the resolved API-key context. */
interface AgentAuthenticatedRequest extends Request {
  apiKey?: {
    id: string;
    organizationId: string;
    workspaceId?: string | null;
    permissions?: string[];
    scopes?: string[];
  };
}

/**
 * AgentPolicyDistributionController — the config-sync READ channel the TFO-Agent
 * collectors pull to receive their dimension policies (Wave 6).
 *
 * Route base `/api/v2/cardinality/agent`. Authenticated with the SAME agent /
 * collector API-key guard used by the agent register/heartbeat endpoints
 * (`TfoApiKeyGuard`, SHA-256 key-hash lookup). The organization is derived
 * STRICTLY from the authenticated key record (`req.apiKey.organizationId`) —
 * never from a header/query — so a collector can only ever pull its own org's
 * policies. Only `active`/`canary` versions are distributed.
 */
@ApiTags("cardinality-agent")
@ApiSecurity("api-key")
@Controller("cardinality/agent")
@UseGuards(TfoApiKeyGuard)
export class AgentPolicyDistributionController {
  constructor(private readonly queryBus: QueryBus) {}

  private orgId(req: AgentAuthenticatedRequest): string {
    const org = req.apiKey?.organizationId;
    if (!org) {
      throw new UnauthorizedException("API key has no organization scope");
    }
    return org;
  }

  @Get("dimension-policies")
  @ApiOperation({
    summary: "Pull active dimension policies for this collector's org",
    description:
      "Config-sync distribution: returns the current active (or canary) dimension policy per collector capability for the authenticated agent's organization — allowlists, per-attribute caps, and normalization rules, with the policy version for versioned rollout. Agent-authenticated (TFO API key); org derived from the key, never the request.",
  })
  @ApiOkResponse({ type: DistributedPolicyResponse, isArray: true })
  async getPolicies(
    @Req() req: AgentAuthenticatedRequest,
    @Query() query: DistributionQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new GetDistributedPoliciesQuery(this.orgId(req), query.capability),
    );
    return { success: true, data: data ?? [] };
  }
}
