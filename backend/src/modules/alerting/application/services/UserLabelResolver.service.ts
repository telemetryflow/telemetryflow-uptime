import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { UserEntity } from "@/modules/iam/infrastructure/persistence/entities/User.entity";

/**
 * Resolves user IDs to human-readable actor labels ("Full Name (email)").
 *
 * Alert instances persist acknowledgedBy/resolvedBy as raw user UUIDs; the
 * Operations event feed and detail panels used to display the bare UUID.
 * This resolver turns IDs into names, memoized per-process with a small TTL
 * so hot paths (event feeds fan out many rows) don't query per row.
 */


@Injectable()
export class UserLabelResolver {
  private static readonly TTL_MS = 60_000;
  private static readonly MAX_IDS = 200;
  private readonly logger = new Logger(UserLabelResolver.name);
  private cache = new Map<string, string>();
  private cacheReadyAt = 0;
  private pending: Promise<void> | null = null;

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  /** Warm the memo table (call once per request batch; fire-and-forget OK). */
  async warm(): Promise<void> {
    if (Date.now() - this.cacheReadyAt < UserLabelResolver.TTL_MS) return;
    if (this.pending) return this.pending;
    this.pending = (async () => {
      try {
        const rows = await this.userRepo.find({
          select: ["id", "email", "firstName", "lastName"],
          take: UserLabelResolver.MAX_IDS,
        });
        this.cache.clear();
        for (const r of rows) this.cache.set(r.id, this.format(r));
        this.cacheReadyAt = Date.now();
      } catch (err) {
        this.logger.debug(
          `UserLabelResolver warm failed: ${err instanceof Error ? err.message : err}`,
        );
      } finally {
        this.pending = null;
      }
    })();
    return this.pending;
  }

  /**
   * Resolve a stored actor value: user UUID → "Full Name (email)";
   * "system"/free-text values pass through unchanged.
   */
  resolve(actor?: string | null): string | undefined {
    if (!actor) return undefined;
    if (!this.isUuid(actor)) return actor; // "system" or already a name
    return this.cache.get(actor) ?? undefined;
  }

  private isUuid(v: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  }

  private format(r: { email: string; firstName?: string | null; lastName?: string | null }): string {
    const name = [r.firstName, r.lastName].filter(Boolean).join(" ").trim();
    return name ? `${name} (${r.email})` : r.email;
  }
}
