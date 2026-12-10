import {
  PREDICTION_MODEL_REPOSITORY,
  type IPredictionModelRepository,
} from "../IPredictionModelRepository";
import { PredictionModel, type PredictionModelProps } from "../../aggregates/PredictionModel";

jest.mock("../../events/HighRiskPredicted.event", () => ({
  HighRiskPredictedEvent: jest.fn(),
}));
jest.mock("../../events/PredictionEvaluated.event", () => ({
  PredictionEvaluatedEvent: jest.fn(),
}));

function makeModel(id = "model-001"): PredictionModel {
  const props: PredictionModelProps = {
    id,
    organizationId: "org-001",
    name: "Test Model",
    resourceType: "memory",
    algorithm: "linear-regression",
    horizons: ["24h"],
    lookbackMultiplier: 1,
    alertThreshold: 0.75,
    holtWintersConfig: { alpha: 0.2, beta: 0.1, gamma: 0.1 },
    notificationChannelIds: [],
    isEnabled: true,
    state: "active",
  };
  return new PredictionModel(props);
}

function makeMockRepo(): IPredictionModelRepository {
  const model = makeModel();
  return {
    findById: jest.fn().mockResolvedValue(model),
    findAll: jest.fn().mockResolvedValue({ items: [model], total: 1 }),
    findEnabled: jest.fn().mockResolvedValue([model]),
    save: jest.fn().mockImplementation(async (m: PredictionModel) => m),
    update: jest.fn().mockImplementation(async (m: PredictionModel) => m),
    delete: jest.fn().mockResolvedValue(undefined),
  };
}

describe("IPredictionModelRepository", () => {
  it("should export the PREDICTION_MODEL_REPOSITORY token", () => {
    expect(PREDICTION_MODEL_REPOSITORY).toBe("PREDICTION_MODEL_REPOSITORY");
  });

  describe("mock contract", () => {
    let repo: IPredictionModelRepository;

    beforeEach(() => {
      repo = makeMockRepo();
    });

    it("findById should resolve with a PredictionModel or null", async () => {
      const result = await repo.findById("model-001", "org-001");
      expect(result).toBeInstanceOf(PredictionModel);
    });

    it("findAll should resolve with items array and total count", async () => {
      const result = await repo.findAll("org-001");
      expect(Array.isArray(result.items)).toBe(true);
      expect(typeof result.total).toBe("number");
    });

    it("findEnabled should resolve with an array of PredictionModels", async () => {
      const result = await repo.findEnabled("org-001");
      expect(Array.isArray(result)).toBe(true);
      result.forEach((m) => expect(m).toBeInstanceOf(PredictionModel));
    });

    it("save should resolve with the persisted model", async () => {
      const model = makeModel("model-002");
      const result = await repo.save(model);
      expect(result).toBeInstanceOf(PredictionModel);
    });

    it("update should resolve with the updated model", async () => {
      const model = makeModel();
      const result = await repo.update(model);
      expect(result).toBeInstanceOf(PredictionModel);
    });

    it("delete should resolve without returning a value", async () => {
      await expect(repo.delete("model-001", "org-001")).resolves.toBeUndefined();
    });
  });
});
