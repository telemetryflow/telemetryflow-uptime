import { ErrorIssueRepository } from "../ErrorIssueRepository";
import {
  ErrorIssueEntity,
  ErrorIssueFingerprintEntity,
  IssueState,
} from "../entities";
import type { UpsertIssueInput } from "../../../domain/repositories/IErrorIssueRepository";

/**
 * Guards the short-id allocation race fix: concurrent first-sightings in the
 * same project must not collide on UNIQUE(project_id, short_id). The repository
 * serializes allocation with a transaction-scoped advisory lock taken BEFORE the
 * issue INSERT in the first-sighting path, and skips it on the hot
 * existing-issue path. See ErrorIssueRepository.upsertForFingerprint.
 */
describe("ErrorIssueRepository.upsertForFingerprint — short_id allocation", () => {
  const input: UpsertIssueInput = {
    tenantId: "11111111-1111-1111-1111-111111111111",
    projectId: "22222222-2222-2222-2222-222222222222",
    fingerprint: "fp-abc",
    fingerprintVersion: 1,
    title: "NullPointerException",
    culprit: "CartService.total",
    level: "error",
    release: "1.0.0",
  };

  type Call = "lock" | "save";

  function buildRepo(opts: {
    existingFingerprint: { issueId: string } | null;
    existingIssue?: Partial<ErrorIssueEntity> | null;
    savedId?: string;
    winnerIssueId?: string;
    count?: number;
    calls: Call[];
  }) {
    const qb = {
      insert: () => qb,
      into: () => qb,
      values: () => qb,
      orIgnore: () => qb,
      execute: jest.fn().mockResolvedValue({}),
    };

    const findOne = jest
      .fn()
      // 1st call = existing-fingerprint check
      .mockResolvedValueOnce(opts.existingFingerprint)
      // 2nd call (first-sighting only) = winner re-read
      .mockResolvedValueOnce(
        opts.winnerIssueId ? { issueId: opts.winnerIssueId } : null,
      );

    const fpRepo = { findOne, createQueryBuilder: () => qb };

    const issueRepo = {
      findOne: jest.fn().mockResolvedValue(opts.existingIssue ?? null),
      count: jest.fn().mockResolvedValue(opts.count ?? 41),
      create: (x: unknown) => x,
      merge: (a: unknown, b: unknown) => ({ ...(a as object), ...(b as object) }),
      save: jest.fn().mockImplementation(async (e: { id?: string }) => {
        opts.calls.push("save");
        return { ...e, id: opts.savedId ?? "issue-new" };
      }),
      delete: jest.fn().mockResolvedValue({}),
    };

    const tx = {
      getRepository: (entity: unknown) =>
        entity === ErrorIssueFingerprintEntity ? fpRepo : issueRepo,
      query: jest.fn().mockImplementation(async (sql: string) => {
        if (sql.includes("pg_advisory_xact_lock")) opts.calls.push("lock");
        return [];
      }),
    };

    const issues = {
      manager: {
        transaction: (cb: (tx: unknown) => Promise<unknown>) => cb(tx),
      },
    };

    const repo = new ErrorIssueRepository(
      issues as never,
      fpRepo as never,
      {} as never,
    );
    return { repo, tx, issueRepo };
  }

  it("takes an advisory lock BEFORE the INSERT on first sighting", async () => {
    const calls: Call[] = [];
    const { repo, tx } = buildRepo({
      existingFingerprint: null,
      savedId: "issue-new",
      winnerIssueId: "issue-new", // we win the fingerprint race
      count: 41,
      calls,
    });

    const result = await repo.upsertForFingerprint(input);

    expect(tx.query).toHaveBeenCalledWith(
      "SELECT pg_advisory_xact_lock(hashtext($1)::bigint)",
      [input.projectId],
    );
    // Lock must be acquired before the row is written, or the race remains.
    expect(calls).toEqual(["lock", "save"]);
    expect(result).toMatchObject({
      issueId: "issue-new",
      shortId: "42",
      created: true,
    });
  });

  it("does NOT take the advisory lock on the hot existing-issue path", async () => {
    const calls: Call[] = [];
    const { repo, tx } = buildRepo({
      existingFingerprint: { issueId: "issue-7" },
      existingIssue: {
        id: "issue-7",
        state: IssueState.UNRESOLVED,
        shortId: "7",
      },
      calls,
    });

    const result = await repo.upsertForFingerprint(input);

    expect(tx.query).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
    expect(result).toMatchObject({
      issueId: "issue-7",
      shortId: "7",
      created: false,
    });
  });
});
