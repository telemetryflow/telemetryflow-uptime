import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  ParseUUIDPipe,
  Logger,
  NotFoundException,
  BadRequestException,
  Inject,
} from "@nestjs/common";
import { SafePathPipe } from "@/shared/pipes/SafePathPipe";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { Response, Request } from "express";
import axios from "axios";
import * as http from "http";
import * as https from "https";
import { assertTenantTarget, tenantTargetLookup } from "@/shared/tenant-target-guard";
import { normalizeAgentEndpoint } from "../../application/utils/agentEndpoint";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  CLUSTER_REPOSITORY,
  IClusterRepository,
} from "../../domain/repositories";
import { ClusterId } from "../../domain/value-objects";

// Re-check the address actually dialled, so DNS rebinding cannot bypass the guard.
const PINNED_AGENTS = {
  httpAgent: new http.Agent({ lookup: tenantTargetLookup }),
  httpsAgent: new https.Agent({ lookup: tenantTargetLookup }),
  proxy: false as const,
};

/**
 * Proxies real-time requests from the frontend to the TFO Agent HTTP API.
 * Currently supports pod log streaming (SSE) via the agent's /api/v1/pods/:ns/:pod/logs endpoint.
 */
@ApiTags("monitoring-kubernetes")
@ApiBearerAuth()
@Controller("monitoring/kubernetes")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AgentProxyController {
  private readonly logger = new Logger(AgentProxyController.name);

  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepo: IClusterRepository,
  ) {}

  @Get("clusters/:clusterId/pods/:namespace/:pod/logs/stream")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Stream pod logs via Agent API (SSE)" })
  @ApiParam({ name: "clusterId", description: "Cluster UUID" })
  @ApiParam({ name: "namespace", description: "Pod namespace" })
  @ApiParam({ name: "pod", description: "Pod name" })
  @ApiQuery({ name: "container", required: false, description: "Container name" })
  @ApiQuery({ name: "follow", required: false, description: "Stream (SSE) mode", type: Boolean })
  @ApiQuery({ name: "tailLines", required: false, description: "Number of lines to tail", type: Number })
  @ApiQuery({ name: "sinceSeconds", required: false, description: "Logs since N seconds ago", type: Number })
  @ApiQuery({ name: "previous", required: false, description: "Previous container logs", type: Boolean })
  @ApiResponse({ status: 200, description: "Log lines (SSE or JSON)" })
  async streamPodLogs(
    @Req() req: Request & { user: AuthenticatedUser },
    @Res() res: Response,
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Param("namespace", SafePathPipe) namespace: string,
    @Param("pod", SafePathPipe) podName: string,
    @Query("container") container?: string,
    @Query("follow") follow?: string,
    @Query("tailLines") tailLines?: string,
    @Query("sinceSeconds") sinceSeconds?: string,
    @Query("previous") previous?: string,
  ) {
    // Look up agent endpoint from cluster entity
    const cluster = await this.clusterRepo.findById(
      ClusterId.fromString(clusterId),
    );
    if (!cluster) throw new NotFoundException(`Cluster ${clusterId} not found`);
    if (cluster.getOrganizationId() !== req.user.organizationId) {
      throw new NotFoundException(`Cluster ${clusterId} not found`);
    }

    const agentEndpoint = cluster.getAgentEndpoint();
    if (!agentEndpoint) {
      throw new BadRequestException(
        "Agent API endpoint not configured for this cluster. Enable agent_api in the TFO Agent config.",
      );
    }

    // SSRF hardening: the agent endpoint is attacker-influenceable (set by the
    // TFO agent via the API-key-guarded cluster sync). A private/in-cluster
    // address is LEGITIMATE here (the agent runs inside the customer cluster),
    // so we must not block all private ranges — only cloud-metadata targets.
    const agentOrigin = await this.assertAgentEndpointSafe(agentEndpoint);

    // Build agent API URL
    const params = new URLSearchParams();
    if (container) params.set("container", container);
    if (follow === "true") params.set("follow", "true");
    if (tailLines) params.set("tailLines", tailLines);
    if (sinceSeconds) params.set("sinceSeconds", sinceSeconds);
    if (previous === "true") params.set("previous", "true");
    params.set("timestamps", "true");

    const agentUrl = `${agentOrigin}/api/v1/pods/${encodeURIComponent(namespace)}/${encodeURIComponent(podName)}/logs?${params.toString()}`;

    this.logger.debug(`Proxying pod logs: ${agentUrl}`);

    try {
      if (follow === "true") {
        // SSE streaming mode — proxy the stream
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders();

        const response = await axios.get(agentUrl, {
          responseType: "stream",
          timeout: 0, // No timeout for streaming
          maxRedirects: 0, // SSRF: do not follow redirects to internal hosts
          ...PINNED_AGENTS,
          headers: this.getAgentAuthHeaders(cluster),
        });

        // Pipe the SSE stream to the client
        response.data.on("data", (chunk: Buffer) => {
          res.write(chunk);
        });

        response.data.on("end", () => {
          res.end();
        });

        response.data.on("error", (err: Error) => {
          this.logger.warn(`Pod log stream error: ${err.message}`);
          res.end();
        });

        // Handle client disconnect
        req.on("close", () => {
          response.data.destroy();
        });
      } else {
        // Non-streaming mode — forward JSON response
        const response = await axios.get(agentUrl, {
          timeout: 30000,
          maxRedirects: 0, // SSRF: do not follow redirects to internal hosts
          ...PINNED_AGENTS,
          headers: this.getAgentAuthHeaders(cluster),
        });
        res.json(response.data);
      }
    } catch (err: any) {
      this.logger.error(`Agent proxy error: ${err.message}`);
      if (!res.headersSent) {
        res
          .status(err.response?.status || 502)
          .json({ error: `Agent API error: ${err.message}` });
      }
    }
  }

  /**
   * SSRF guard for the stored agent endpoint. Rows written before validation on
   * ingest may hold anything, so the value is re-validated and re-resolved here.
   */
  private async assertAgentEndpointSafe(agentEndpoint: string): Promise<string> {
    try {
      const origin = normalizeAgentEndpoint(agentEndpoint);
      await assertTenantTarget(new URL(origin).hostname);
      return origin;
    } catch (error) {
      this.logger.warn(`Refused agent endpoint: ${(error as Error).message}`);
      throw new BadRequestException("Agent endpoint is not allowed");
    }
  }

  private getAgentAuthHeaders(cluster: any): Record<string, string> {
    const headers: Record<string, string> = {};
    const apiKeyId = cluster.getApiKeyId?.();
    if (apiKeyId) {
      headers["X-TelemetryFlow-Key-ID"] = apiKeyId;
    }
    return headers;
  }
}
