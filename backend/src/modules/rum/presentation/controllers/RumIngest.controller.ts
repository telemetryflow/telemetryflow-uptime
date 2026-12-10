import {
  Controller,
  Post,
  Options,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  Logger,
  UseGuards,
  ServiceUnavailableException,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Request, Response } from 'express';
import {
  RumIngestionAuthGuard,
  RumAuthenticatedRequest,
  TFO_RUM_KEY_HEADER,
  TFO_RUM_QUERY_PARAM,
  RUM_PUBLIC_KEY_PREFIX,
} from '../guards/RumIngestionAuth.guard';
import { RumBeaconRequest } from '../dto/RumBeacon.request';
import {
  RumBeaconNormalizer,
  RumIngestWriter,
  RumNormalizeContext,
} from '../services';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';
import { Public } from "@/shared/security/route-security";

const CORS_MAX_AGE_SECONDS = 600;

/**
 * RumIngestController — the PUBLIC, browser-facing RUM ingestion edge (Wave 3).
 *
 * Routes (excluded from the /api/v2 global prefix, mirroring the OTLP edge):
 *   POST    /v1/rum/traces   — browser OTLP/JSON trace beacons
 *   POST    /v1/rum/metrics  — browser OTLP/JSON web-vitals metric beacons
 *   OPTIONS /v1/rum/*        — CORS preflight
 *
 * Auth model: NO JWT, NO secret API key. Trust = per-app PUBLIC key
 * (`?tfo_rum=` / `X-TFO-RUM-Key`) + server-side origin allowlist + bot denylist +
 * per-app rate limit, all enforced by RumIngestionAuthGuard. The organization is
 * ALWAYS derived from the resolved app — never from the request body. Payloads are
 * hard-capped and normalized before any ClickHouse write.
 *
 * Kill-switch: RUM_INGESTION_ENABLED must be truthy or the POST routes return 503.
 */
@ApiTags('rum/ingest')
@Controller()
export class RumIngestController implements OnModuleInit {
  private readonly logger = new Logger('RumIngest');

  onModuleInit(): void {
    // Surface the kill-switch state at startup so an unset flag (which makes all
    // beacon POSTs return 503) is not silently missed in ops runbooks.
    if (!process.env.RUM_INGESTION_ENABLED) {
      this.logger.warn(
        'RUM_INGESTION_ENABLED is not set; RUM ingest endpoints will return 503 until it is truthy',
      );
    }
  }

  constructor(
    private readonly normalizer: RumBeaconNormalizer,
    private readonly writer: RumIngestWriter,
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
  ) {}

  @Post('v1/rum/traces')
  @UseGuards(RumIngestionAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ingest browser RUM trace beacons (OTLP/JSON, public-key auth)' })
  @ApiResponse({ status: 200, description: 'Beacon accepted' })
  @ApiResponse({ status: 401, description: 'Invalid or missing public key' })
  @ApiResponse({ status: 403, description: 'Origin not allowed / bot rejected' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @ApiResponse({ status: 503, description: 'RUM ingestion disabled' })
  async ingestTraces(
    @Body() body: RumBeaconRequest,
    @Req() req: RumAuthenticatedRequest,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    this.assertEnabled();
    const ctx = this.context(req);
    try {
      const rows = this.normalizer.normalizeTraces(body, ctx);
      await this.writer.write(rows);
      this.logger.log(
        `[traces] app=${ctx.appId} sessions=${rows.sessions.length} views=${rows.views.length} ` +
          `errors=${rows.errors.length} resources=${rows.resources.length} dropped=${rows.dropped}`,
      );
    } catch (error) {
      // Best-effort edge: never surface internals to an untrusted browser.
      this.logger.error(`[traces] normalization/write failed: ${(error as Error).message}`);
    }
    return { partialSuccess: {} };
  }

  @Post('v1/rum/metrics')
  @UseGuards(RumIngestionAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ingest browser RUM web-vitals beacons (OTLP/JSON, public-key auth)' })
  @ApiResponse({ status: 200, description: 'Beacon accepted' })
  @ApiResponse({ status: 401, description: 'Invalid or missing public key' })
  @ApiResponse({ status: 403, description: 'Origin not allowed / bot rejected' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @ApiResponse({ status: 503, description: 'RUM ingestion disabled' })
  async ingestMetrics(
    @Body() body: RumBeaconRequest,
    @Req() req: RumAuthenticatedRequest,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    this.assertEnabled();
    const ctx = this.context(req);
    try {
      const rows = this.normalizer.normalizeMetrics(body, ctx);
      await this.writer.write(rows);
      this.logger.log(
        `[metrics] app=${ctx.appId} sessions=${rows.sessions.length} views=${rows.views.length} dropped=${rows.dropped}`,
      );
    } catch (error) {
      this.logger.error(`[metrics] normalization/write failed: ${(error as Error).message}`);
    }
    return { partialSuccess: {} };
  }

  @Public("CORS preflight")
  @Options('v1/rum/traces')
  @ApiExcludeEndpoint()
  async preflightTraces(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.handlePreflight(req, res);
  }

  @Public("CORS preflight")
  @Options('v1/rum/metrics')
  @ApiExcludeEndpoint()
  async preflightMetrics(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.handlePreflight(req, res);
  }

  // ── helpers ────────────────────────────────────────────────────────────

  private async handlePreflight(req: Request, res: Response): Promise<void> {
    // Preflight carries the per-app public key in the URL (`?tfo_rum=`), so we
    // CAN resolve the app and validate the requesting Origin against its
    // allowlist here — only echo Access-Control-Allow-Origin when the origin is
    // actually permitted. Echoing an arbitrary Origin (previous behavior) let
    // any site believe cross-origin POSTs were allowed. No credentials are ever
    // allowed on this edge.
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      `Content-Type, ${TFO_RUM_KEY_HEADER}`,
    );
    res.setHeader('Access-Control-Max-Age', String(CORS_MAX_AGE_SECONDS));

    const origin = req.headers['origin'];
    if (typeof origin === 'string' && origin && (await this.originAllowed(req, origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }

    res.status(HttpStatus.NO_CONTENT).send();
  }

  /**
   * Resolve the per-app public key from the preflight URL (query param or
   * header) and confirm the app is active and the origin is allowlisted.
   * Fail-closed: any lookup error → not allowed (no permissive CORS header).
   */
  private async originAllowed(req: Request, origin: string): Promise<boolean> {
    try {
      const raw =
        (typeof req.query?.[TFO_RUM_QUERY_PARAM] === 'string'
          ? (req.query[TFO_RUM_QUERY_PARAM] as string)
          : undefined) ??
        (typeof req.headers[TFO_RUM_KEY_HEADER] === 'string'
          ? (req.headers[TFO_RUM_KEY_HEADER] as string)
          : undefined);
      const publicKey = raw?.trim();
      if (!publicKey || !publicKey.startsWith(RUM_PUBLIC_KEY_PREFIX)) {
        return false;
      }
      const app = await this.rumAppRepository.findByPublicKey(publicKey);
      if (!app || app.isDeleted() || !app.getIsActive()) {
        return false;
      }
      return app.acceptsOrigin(origin);
    } catch (error) {
      this.logger.warn(`[preflight] origin check failed: ${(error as Error).message}`);
      return false;
    }
  }

  private context(req: RumAuthenticatedRequest): RumNormalizeContext {
    return {
      organizationId: req.rumAuth.organizationId,
      appId: req.rumAuth.appId,
      samplingRate: req.rumAuth.samplingRate,
    };
  }

  private assertEnabled(): void {
    const flag = (process.env.RUM_INGESTION_ENABLED || '').toLowerCase();
    if (flag !== 'true' && flag !== '1' && flag !== 'yes') {
      throw new ServiceUnavailableException('RUM ingestion is disabled');
    }
  }
}
