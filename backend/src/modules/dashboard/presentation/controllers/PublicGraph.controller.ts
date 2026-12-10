/**
 * PublicGraph controller — NO authentication required.
 * Two endpoints:
 *  1. GET /public/graphs/:token  — full 48-char token → graph metadata (JSON)
 *  2. GET /s/:code               — 8-char short code  → 302 redirect to frontend public view
 */
import {
  Controller,
  Get,
  Param,
  NotFoundException,
  Redirect,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from "@nestjs/swagger";
import { SharedGraphService } from "../../application/services/SharedGraph.service";
import { Public } from "@/shared/security/route-security";

@ApiTags("Public Graphs")
@Controller("public/graphs")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
export class PublicGraphController {
  constructor(private readonly sharedGraphService: SharedGraphService) {}

  /**
   * Resolve a short code to graph metadata (JSON).
   * Used by the frontend /s/:code route to resolve the token without a redirect.
   * Must be registered BEFORE the :token route so it doesn't conflict.
   */
  @Public("share-token protected public view")
  @Get("s/:code")
  @ApiOperation({ summary: "Resolve short code to shared graph metadata (no login required)" })
  @ApiParam({ name: "code", description: "8-char short code" })
  @ApiResponse({ status: 200, description: "Shared graph metadata" })
  @ApiResponse({ status: 404, description: "Short code not found or expired" })
  async getByShortCode(@Param("code") code: string) {
    const result = await this.sharedGraphService.resolveShortCode(code);
    if (!result) {
      throw new NotFoundException("Short URL not found or has expired");
    }
    return result;
  }

  /**
   * Resolve a public share token to graph metadata (JSON).
   * Used by the embedded frontend public view at /public/graphs/:token.
   */
  @Public("share-token protected public view")
  @Get(":token")
  @ApiOperation({ summary: "Get a shared graph by public token (no login required)" })
  @ApiParam({ name: "token", description: "Public share token (48-char hex)" })
  @ApiResponse({ status: 200, description: "Shared graph metadata" })
  @ApiResponse({ status: 404, description: "Token not found, expired, or graph is not public" })
  async getByToken(@Param("token") token: string) {
    const result = await this.sharedGraphService.resolveToken(token);
    if (!result) {
      throw new NotFoundException("Shared graph not found or link has expired");
    }
    return result;
  }
}

/** Short URL redirect controller — mounted at /s */
@ApiTags("Public Graphs")
@Controller("s")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
export class ShortGraphController {
  constructor(private readonly sharedGraphService: SharedGraphService) {}

  /**
   * Redirect a short code to the full public graph frontend route.
   * e.g. GET /s/aBcD1234 → 302 /public/graphs/:publicToken
   */
  @Public("share-token protected public view")
  @Get(":code")
  @Redirect()
  @ApiOperation({ summary: "Short URL redirect for shared graphs (no login required)" })
  @ApiParam({ name: "code", description: "8-char short code" })
  @ApiResponse({ status: 302, description: "Redirect to public graph view" })
  @ApiResponse({ status: 404, description: "Short code not found or expired" })
  async redirectShortCode(@Param("code") code: string) {
    const result = await this.sharedGraphService.resolveShortCode(code);
    if (!result || !result.publicToken) {
      throw new NotFoundException("Short URL not found or has expired");
    }
    // Redirect to the frontend public graph page (SPA handles rendering)
    return { url: `/public/graphs/${result.publicToken}`, statusCode: 302 };
  }
}
