import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { v4 as uuidv4 } from "uuid";
import { randomBytes } from "crypto";
import { SharedGraphEntity } from "../../infrastructure/entities/SharedGraph.entity";

export interface ShareGraphParams {
  organizationId: string;
  workspaceId?: string;
  graphId: string;
  title: string;
  defaultQueries: object[];
  createdBy: string;
  expiresAt?: Date;
}

export interface SharedGraphPublicDto {
  graphId: string;
  title: string;
  defaultQueries: object[];
  isPublic: boolean;
  publicToken: string | null;
  shareUrl: string | null;
  shortCode: string | null;
  shortUrl: string | null;
  expiresAt: Date | null;
  createdAt: Date;
}

@Injectable()
export class SharedGraphService {
  private readonly logger = new Logger(SharedGraphService.name);

  constructor(
    @InjectRepository(SharedGraphEntity)
    private readonly repo: Repository<SharedGraphEntity>,
  ) {}

  private generateToken(): string {
    return randomBytes(24).toString("hex"); // 48 hex chars ≤ 64 col limit
  }

  /** Generate an 8-char base62 short code */
  private generateShortCode(): string {
    const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const bytes = randomBytes(8);
    return Array.from(bytes)
      .map((b) => alphabet[b % alphabet.length])
      .join("");
  }

  /**
   * Get current share state for a graph (null if never shared).
   */
  async getShare(
    graphId: string,
    organizationId: string,
  ): Promise<SharedGraphPublicDto | null> {
    const entity = await this.repo.findOne({ where: { graphId, organizationId } });
    if (!entity) return null;
    return this.toDto(entity);
  }

  /**
   * Create or refresh the share record and enable it.
   * Generates a new publicToken if none exists.
   */
  async share(params: ShareGraphParams): Promise<SharedGraphPublicDto> {
    let entity = await this.repo.findOne({
      where: {
        graphId: params.graphId,
        organizationId: params.organizationId,
      },
    });

    if (entity) {
      // Refresh token + re-enable
      entity.isPublic = true;
      entity.publicToken = entity.publicToken ?? this.generateToken();
      entity.shortCode = entity.shortCode ?? this.generateShortCode();
      entity.title = params.title;
      entity.defaultQueries = params.defaultQueries;
      entity.expiresAt = params.expiresAt ?? null;
    } else {
      entity = this.repo.create({
        id: uuidv4(),
        organizationId: params.organizationId,
        workspaceId: params.workspaceId ?? null,
        graphId: params.graphId,
        title: params.title,
        isPublic: true,
        publicToken: this.generateToken(),
        shortCode: this.generateShortCode(),
        expiresAt: params.expiresAt ?? null,
        defaultQueries: params.defaultQueries,
        createdBy: params.createdBy,
      });
    }

    await this.repo.save(entity);
    return this.toDto(entity);
  }

  /**
   * Disable public access (keeps the token for potential re-enable).
   */
  async unshare(graphId: string, organizationId: string): Promise<void> {
    const entity = await this.repo.findOne({ where: { graphId, organizationId } });
    if (!entity) return; // Nothing to unshare
    entity.isPublic = false;
    await this.repo.save(entity);
  }

  /**
   * Regenerate the public token (invalidates the old link).
   */
  async regenerateToken(
    graphId: string,
    organizationId: string,
  ): Promise<SharedGraphPublicDto> {
    const entity = await this.repo.findOne({ where: { graphId, organizationId } });
    if (!entity) {
      throw new NotFoundException(`No share record found for graph ${graphId}`);
    }
    entity.publicToken = this.generateToken();
    await this.repo.save(entity);
    return this.toDto(entity);
  }

  /**
   * Resolve a public token to the shared graph metadata (no auth required).
   * Returns null when not found, expired, or not public.
   */
  async resolveToken(token: string): Promise<SharedGraphPublicDto | null> {
    const entity = await this.repo.findOne({ where: { publicToken: token, isPublic: true } });
    if (!entity) return null;
    if (entity.expiresAt && entity.expiresAt < new Date()) {
      this.logger.debug(`Shared graph ${entity.graphId} token expired`);
      return null;
    }
    return this.toDto(entity);
  }

  /**
   * Resolve a short code to the shared graph metadata (no auth required).
   * Used by the /s/:code redirect endpoint.
   */
  async resolveShortCode(code: string): Promise<SharedGraphPublicDto | null> {
    const entity = await this.repo.findOne({ where: { shortCode: code, isPublic: true } });
    if (!entity) return null;
    if (entity.expiresAt && entity.expiresAt < new Date()) {
      this.logger.debug(`Shared graph ${entity.graphId} short code expired`);
      return null;
    }
    return this.toDto(entity);
  }

  private toDto(entity: SharedGraphEntity): SharedGraphPublicDto {
    return {
      graphId: entity.graphId,
      title: entity.title,
      defaultQueries: entity.defaultQueries as object[],
      isPublic: entity.isPublic,
      publicToken: entity.isPublic ? entity.publicToken : null,
      shareUrl: entity.isPublic && entity.publicToken
        ? `/public/graphs/${entity.publicToken}`
        : null,
      shortCode: entity.isPublic ? entity.shortCode : null,
      shortUrl: entity.isPublic && entity.shortCode
        ? `/s/${entity.shortCode}`
        : null,
      expiresAt: entity.expiresAt,
      createdAt: entity.createdAt,
    };
  }
}
