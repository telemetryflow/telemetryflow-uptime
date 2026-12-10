/**
 * Suspect commits (spec §14.4, Phase 4 foundation) — PURE ranking.
 *
 * Given the in-app stack frames of an error and a set of candidate commits,
 * rank the commits most likely to have introduced the bug by overlap between
 * the crashing files and the files each commit touched, with recency as a
 * tie-breaker (more recent ranks higher). No I/O — real GitHub/GitLab commit
 * fetching is a deferred follow-up; this ranks whatever commits are supplied.
 */

export interface SuspectFrame {
  filename: string;
  function?: string;
  module?: string;
  inApp?: boolean;
}

export interface CandidateCommit {
  sha: string;
  author: string;
  message: string;
  files: string[];
  committedAt: string | Date;
}

export interface RankedCommit {
  commit: CandidateCommit;
  score: number;
  matchedFiles: string[];
}

/** Last path segment, lower-cased, without query/hash noise. */
function basename(path: string): string {
  const clean = String(path ?? "").split(/[?#]/)[0];
  const seg = clean.split(/[\\/]/).pop() ?? clean;
  return seg.trim().toLowerCase();
}

function toMs(t: string | Date): number {
  const ms = t instanceof Date ? t.getTime() : Date.parse(String(t));
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Rank candidate commits against an error's in-app frames.
 * - Overlap dominates: a commit touching a crashing file always outranks one
 *   that does not (one matched file ≥ 1.0; the recency bonus is < 1.0).
 * - Recency only breaks ties, scaled across the supplied commit set.
 * Returns commits with at least one matched file, highest score first.
 */
export function rankSuspectCommits(
  frames: SuspectFrame[],
  commits: CandidateCommit[],
): RankedCommit[] {
  if (!frames?.length || !commits?.length) return [];

  // Crashing files: prefer explicit in-app frames, else all frames.
  const inApp = frames.filter((f) => f.inApp);
  const crashing = (inApp.length ? inApp : frames)
    .map((f) => basename(f.filename))
    .filter(Boolean);
  const crashingSet = new Set(crashing);
  if (crashingSet.size === 0) return [];

  const times = commits.map((c) => toMs(c.committedAt));
  const minT = Math.min(...times);
  const maxT = Math.max(...times);
  const span = maxT - minT;

  const ranked: RankedCommit[] = [];
  for (const commit of commits) {
    const matchedFiles = (commit.files ?? []).filter((f) =>
      crashingSet.has(basename(f)),
    );
    if (matchedFiles.length === 0) continue;

    // Recency bonus in [0, 1) so it never outranks an extra matched file.
    const recency = span > 0 ? (toMs(commit.committedAt) - minT) / (span + 1) : 0;
    const score = matchedFiles.length + recency;
    ranked.push({ commit, score, matchedFiles });
  }

  return ranked.sort(
    (a, b) =>
      b.score - a.score ||
      toMs(b.commit.committedAt) - toMs(a.commit.committedAt),
  );
}
