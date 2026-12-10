import { rankSuspectCommits, SuspectFrame, CandidateCommit } from "../suspectCommits";

describe("rankSuspectCommits", () => {
  const frames: SuspectFrame[] = [
    { filename: "src/checkout/CartService.java", function: "total", inApp: true },
    { filename: "org/spring/Framework.java", function: "invoke", inApp: false },
  ];

  const touchingCommit: CandidateCommit = {
    sha: "aaaa1111",
    author: "dev-a",
    message: "refactor cart total",
    files: ["src/checkout/CartService.java", "README.md"],
    committedAt: "2026-11-15T00:00:00Z",
  };
  const unrelatedCommit: CandidateCommit = {
    sha: "bbbb2222",
    author: "dev-b",
    message: "docs",
    files: ["docs/guide.md"],
    committedAt: "2026-11-16T00:00:00Z",
  };

  it("ranks the commit touching the crashing file first", () => {
    const ranked = rankSuspectCommits(frames, [unrelatedCommit, touchingCommit]);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].commit.sha).toBe("aaaa1111");
    expect(ranked[0].matchedFiles).toEqual(["src/checkout/CartService.java"]);
  });

  it("breaks ties by recency (more recent first)", () => {
    const older: CandidateCommit = { ...touchingCommit, sha: "old", committedAt: "2026-11-10T00:00:00Z" };
    const newer: CandidateCommit = { ...touchingCommit, sha: "new", committedAt: "2026-11-18T00:00:00Z" };
    const ranked = rankSuspectCommits(frames, [older, newer]);
    expect(ranked.map((r) => r.commit.sha)).toEqual(["new", "old"]);
  });

  it("lets overlap dominate recency (more matches outranks newer single match)", () => {
    const twoMatch: CandidateCommit = {
      sha: "two",
      author: "d",
      message: "m",
      files: ["src/checkout/CartService.java", "org/spring/Framework.java"],
      committedAt: "2026-11-01T00:00:00Z",
    };
    const oneMatchNewer: CandidateCommit = { ...touchingCommit, sha: "one", committedAt: "2026-11-20T00:00:00Z" };
    // use all frames (the non-inApp Framework.java only matches when inApp ignored);
    const framesAll: SuspectFrame[] = frames.map((f) => ({ ...f, inApp: true }));
    const ranked = rankSuspectCommits(framesAll, [oneMatchNewer, twoMatch]);
    expect(ranked[0].commit.sha).toBe("two");
  });

  it("returns [] for empty frames or commits", () => {
    expect(rankSuspectCommits([], [touchingCommit])).toEqual([]);
    expect(rankSuspectCommits(frames, [])).toEqual([]);
  });
});
