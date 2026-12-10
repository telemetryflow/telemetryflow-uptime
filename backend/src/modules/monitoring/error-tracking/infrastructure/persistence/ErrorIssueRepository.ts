import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
  ListIssuesFilter,
  IssueStatePatch,
  IssueActivityInput,
  IssueExternalLink,
  UpsertIssueInput,
  UpsertIssueResult,
} from "../../domain/repositories/IErrorIssueRepository";
import {
  ErrorIssueEntity,
  ErrorIssueFingerprintEntity,
  ErrorIssueActivityEntity,
  IssueState,
} from "./entities";

/**
 * PostgreSQL repository for Error Tracking Issue state (spec §6.3).
 * Reads/writes the mutable error_issues row, the fingerprint mapping
 * (merge/unmerge) and the activity trail. All reads are tenant-scoped.
 */
@Injectable()
export class ErrorIssueRepository implements IErrorIssueRepository {
  private readonly logger = new Logger(ErrorIssueRepository.name);

  constructor(
    @InjectRepository(ErrorIssueEntity)
    private readonly issues: Repository<ErrorIssueEntity>,
    @InjectRepository(ErrorIssueFingerprintEntity)
    private readonly fingerprints: Repository<ErrorIssueFingerprintEntity>,
    @InjectRepository(ErrorIssueActivityEntity)
    private readonly activity: Repository<ErrorIssueActivityEntity>,
  ) {}

  async upsertForFingerprint(
    input: UpsertIssueInput,
  ): Promise<UpsertIssueResult> {
    // Atomic find-or-create: the fingerprint→issue mapping is the grouping key.
    // Runs in a transaction; the fingerprint insert is conflict-ignored so two
    // concurrent first-sightings converge on one issue (spec §6.3).
    return this.issues.manager.transaction(async (tx) => {
      const fpRepo = tx.getRepository(ErrorIssueFingerprintEntity);
      const issueRepo = tx.getRepository(ErrorIssueEntity);

      const existing = await fpRepo.findOne({
        where: { projectId: input.projectId, fingerprint: input.fingerprint },
      });

      if (existing) {
        const issue = await issueRepo.findOne({
          where: { id: existing.issueId, tenantId: input.tenantId },
        });
        // Regression: a RESOLVED issue receiving a new event flips to REGRESSED.
        let regressed = false;
        if (issue && issue.state === IssueState.RESOLVED) {
          const next = issueRepo.merge(issueRepo.create(issue), {
            state: IssueState.REGRESSED,
            substatus: "regressed",
            resolvedAt: null,
          });
          await issueRepo.save(next);
          regressed = true;
        }
        return {
          issueId: existing.issueId,
          shortId: issue?.shortId ?? "",
          created: false,
          regressed,
        };
      }

      // First sighting: create the issue, then claim the fingerprint.
      //
      // Serialize short-id allocation per project. nextShortId derives the id
      // from count()+1, which is NOT atomic: under the concurrent otlp-ingestion
      // queue two first-sightings in the same project read the same count and
      // compute the same short_id, so the second INSERT violates
      // UNIQUE(project_id, short_id) (error_issues_project_id_short_id_key) and
      // the whole ingest transaction fails. A transaction-scoped advisory lock
      // (auto-released at COMMIT/ROLLBACK) makes allocate+insert atomic per
      // project; the common existing-issue path above never takes the lock, so
      // the hot path is unaffected. Different projects hash to different keys
      // and still run in parallel.
      await tx.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [
        input.projectId,
      ]);

      const shortId = await this.nextShortId(issueRepo, input.projectId);
      const issue = issueRepo.create({
        tenantId: input.tenantId,
        projectId: input.projectId,
        shortId,
        title: input.title,
        culprit: input.culprit || null,
        level: input.level,
        state: IssueState.UNRESOLVED,
        firstRelease: input.release || null,
      });
      const saved = await issueRepo.save(issue);

      await fpRepo
        .createQueryBuilder()
        .insert()
        .into(ErrorIssueFingerprintEntity)
        .values({
          projectId: input.projectId,
          fingerprint: input.fingerprint,
          tenantId: input.tenantId,
          fingerprintVersion: input.fingerprintVersion,
          issueId: saved.id,
        })
        .orIgnore()
        .execute();

      // Re-read to resolve a race: if another tx claimed the fingerprint first,
      // adopt the winner and discard the issue we just created.
      const winner = await fpRepo.findOne({
        where: { projectId: input.projectId, fingerprint: input.fingerprint },
      });
      if (winner && winner.issueId !== saved.id) {
        await issueRepo.delete({ id: saved.id });
        return {
          issueId: winner.issueId,
          shortId: "",
          created: false,
          regressed: false,
        };
      }

      return { issueId: saved.id, shortId, created: true, regressed: false };
    });
  }

  /** Next project-scoped human short id (spec §6.3) — monotonic count + 1. */
  private async nextShortId(
    issueRepo: Repository<ErrorIssueEntity>,
    projectId: string,
  ): Promise<string> {
    const count = await issueRepo.count({ where: { projectId } });
    return String(count + 1);
  }

  async listIssues(filter: ListIssuesFilter): Promise<ErrorIssueEntity[]> {
    const qb = this.issues
      .createQueryBuilder("issue")
      .where("issue.tenant_id = :tenantId", { tenantId: filter.tenantId });

    if (filter.projectIds && filter.projectIds.length > 0) {
      qb.andWhere("issue.project_id IN (:...projectIds)", {
        projectIds: filter.projectIds,
      });
    }
    if (filter.state) {
      qb.andWhere("issue.state = :state", { state: filter.state });
    }
    if (filter.level) {
      qb.andWhere("issue.level = :level", { level: filter.level });
    }
    if (filter.assigneeId) {
      qb.andWhere("issue.assignee_id = :assigneeId", {
        assigneeId: filter.assigneeId,
      });
    }
    if (filter.query) {
      qb.andWhere(
        "(issue.title ILIKE :q OR issue.culprit ILIKE :q OR issue.short_id ILIKE :q)",
        { q: `%${filter.query}%` },
      );
    }

    return qb
      .orderBy("issue.updated_at", "DESC")
      .take(filter.limit)
      .skip(filter.offset)
      .getMany();
  }

  async findById(
    tenantId: string,
    issueId: string,
  ): Promise<ErrorIssueEntity | null> {
    return this.issues.findOne({
      where: { id: issueId, tenantId },
    });
  }

  async findByIds(
    tenantId: string,
    issueIds: string[],
  ): Promise<ErrorIssueEntity[]> {
    if (issueIds.length === 0) return [];
    return this.issues
      .createQueryBuilder("issue")
      .where("issue.tenant_id = :tenantId", { tenantId })
      .andWhere("issue.id IN (:...issueIds)", { issueIds })
      .getMany();
  }

  async applyStatePatch(
    tenantId: string,
    issueId: string,
    patch: IssueStatePatch,
  ): Promise<ErrorIssueEntity | null> {
    const issue = await this.findById(tenantId, issueId);
    if (!issue) return null;

    // Immutable-style update: build the next row, then persist.
    const next = this.issues.merge(this.issues.create(issue), {
      ...(patch.state !== undefined ? { state: patch.state } : {}),
      ...(patch.substatus !== undefined ? { substatus: patch.substatus } : {}),
      ...(patch.assigneeId !== undefined ? { assigneeId: patch.assigneeId } : {}),
      ...(patch.assigneeTeamId !== undefined
        ? { assigneeTeamId: patch.assigneeTeamId }
        : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.ignoreUntil !== undefined
        ? { ignoreUntil: patch.ignoreUntil }
        : {}),
      ...(patch.ignoreUntilCount !== undefined
        ? { ignoreUntilCount: patch.ignoreUntilCount }
        : {}),
      ...(patch.resolvedInRelease !== undefined
        ? { resolvedInRelease: patch.resolvedInRelease }
        : {}),
      ...(patch.resolvedAt !== undefined ? { resolvedAt: patch.resolvedAt } : {}),
      ...(patch.aiSummary !== undefined ? { aiSummary: patch.aiSummary } : {}),
    });

    return this.issues.save(next);
  }

  async addActivity(activity: IssueActivityInput): Promise<void> {
    const row = this.activity.create({
      issueId: activity.issueId,
      type: activity.type,
      actorId: activity.actorId,
      data: activity.data,
    });
    await this.activity.save(row);
  }

  async listActivity(issueId: string, limit: number): Promise<unknown[]> {
    return this.activity.find({
      where: { issueId },
      order: { createdAt: "DESC" },
      take: limit,
    });
  }

  async repointFingerprints(
    tenantId: string,
    fingerprints: string[],
    targetIssueId: string,
  ): Promise<number> {
    if (fingerprints.length === 0) return 0;
    const result = await this.fingerprints
      .createQueryBuilder()
      .update(ErrorIssueFingerprintEntity)
      .set({ issueId: targetIssueId })
      .where("tenant_id = :tenantId", { tenantId })
      .andWhere("fingerprint IN (:...fingerprints)", { fingerprints })
      .execute();
    return result.affected ?? 0;
  }

  async appendExternalLink(
    tenantId: string,
    issueId: string,
    link: IssueExternalLink,
  ): Promise<boolean> {
    const issue = await this.findById(tenantId, issueId);
    if (!issue) return false;

    const existing = Array.isArray(issue.externalLinks)
      ? (issue.externalLinks as IssueExternalLink[])
      : [];

    const alreadyLinked = existing.some(
      (l) => l?.source === link.source && l?.id === link.id,
    );
    if (alreadyLinked) return true; // idempotent — no write

    // Immutable-style update: build the next array, then persist.
    const next = this.issues.merge(this.issues.create(issue), {
      externalLinks: [...existing, link],
    });
    await this.issues.save(next);
    return true;
  }
}

export { ERROR_ISSUE_REPOSITORY };
