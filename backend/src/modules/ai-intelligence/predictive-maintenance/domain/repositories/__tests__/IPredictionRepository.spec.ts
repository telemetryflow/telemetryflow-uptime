import {
  PREDICTION_REPOSITORY,
  type IPredictionRepository,
  type PredictionTimelinePoint,
  type HealthScoreResult,
} from "../IPredictionRepository";

// Build a minimal in-memory mock to verify the contract shape.
function makeMockRepo(): IPredictionRepository {
  return {
    insert: jest.fn().mockResolvedValue(undefined),
    insertBatch: jest.fn().mockResolvedValue(undefined),
    findMany: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    getTimeline: jest.fn().mockResolvedValue([]),
    getHealthScores: jest.fn().mockResolvedValue([]),
  };
}

describe("IPredictionRepository", () => {
  it("should export the PREDICTION_REPOSITORY token as a string", () => {
    expect(typeof PREDICTION_REPOSITORY).toBe("string");
    expect(PREDICTION_REPOSITORY).toBe("PREDICTION_REPOSITORY");
  });

  describe("mock contract", () => {
    let repo: IPredictionRepository;

    beforeEach(() => {
      repo = makeMockRepo();
    });

    it("insert should resolve without returning a value", async () => {
      await expect(repo.insert({} as any)).resolves.toBeUndefined();
    });

    it("insertBatch should resolve without returning a value", async () => {
      await expect(repo.insertBatch([])).resolves.toBeUndefined();
    });

    it("findMany should resolve with items array and total", async () => {
      const result = await repo.findMany("org-1");
      expect(result).toHaveProperty("items");
      expect(result).toHaveProperty("total");
      expect(Array.isArray(result.items)).toBe(true);
    });

    it("getTimeline should resolve with an array", async () => {
      const result = await repo.getTimeline("org-1");
      expect(Array.isArray(result)).toBe(true);
    });

    it("getHealthScores should resolve with an array", async () => {
      const result = await repo.getHealthScores("org-1");
      expect(Array.isArray(result)).toBe(true);
    });

    it("PredictionTimelinePoint shape should include expected fields", () => {
      const point: PredictionTimelinePoint = {
        bucket: "2026-07-01T00:00:00Z",
        avgFailureProbability: 0.4,
        avgHealthScore: 80,
        count: 10,
      };
      expect(point.bucket).toBeDefined();
      expect(point.count).toBeGreaterThan(0);
    });

    it("HealthScoreResult shape should include resourceType and resourceIdentifier", () => {
      const result: HealthScoreResult = {
        resourceType: "cpu",
        resourceIdentifier: "node-1",
        avgHealthScore: 90,
        minHealthScore: 70,
        maxHealthScore: 100,
        predictionCount: 5,
        hour: "2026-07-01T00:00:00Z",
      };
      expect(result.resourceType).toBe("cpu");
      expect(result.resourceIdentifier).toBe("node-1");
    });
  });
});
