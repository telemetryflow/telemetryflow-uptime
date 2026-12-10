import { PredictionModel, type PredictionModelProps } from "../PredictionModel";

// Mock domain events so we don't pull in @nestjs/cqrs internals
jest.mock("../../events/HighRiskPredicted.event", () => ({
  HighRiskPredictedEvent: jest.fn().mockImplementation((...args: unknown[]) => ({
    modelId: args[0],
    organizationId: args[1],
  })),
}));
jest.mock("../../events/PredictionEvaluated.event", () => ({
  PredictionEvaluatedEvent: jest.fn().mockImplementation((...args: unknown[]) => ({
    modelId: args[0],
    organizationId: args[1],
  })),
}));

function makeProps(overrides: Partial<PredictionModelProps> = {}): PredictionModelProps {
  return {
    id: "model-001",
    organizationId: "org-001",
    name: "CPU Failure Predictor",
    resourceType: "cpu",
    algorithm: "holt-winters",
    horizons: ["1h", "6h"],
    lookbackMultiplier: 2,
    alertThreshold: 0.8,
    holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
    notificationChannelIds: ["ch-1"],
    isEnabled: true,
    state: "active",
    ...overrides,
  };
}

describe("PredictionModel", () => {
  describe("constructor / getters", () => {
    it("should expose all props via getters", () => {
      const model = new PredictionModel(makeProps());
      expect(model.id).toBe("model-001");
      expect(model.organizationId).toBe("org-001");
      expect(model.name).toBe("CPU Failure Predictor");
      expect(model.resourceType).toBe("cpu");
      expect(model.algorithm).toBe("holt-winters");
      expect(model.horizons).toEqual(["1h", "6h"]);
      expect(model.alertThreshold).toBe(0.8);
      expect(model.isEnabled).toBe(true);
      expect(model.state).toBe("active");
    });

    it("should default notificationChannelIds to empty array when undefined", () => {
      const model = new PredictionModel(makeProps({ notificationChannelIds: undefined as any }));
      expect(model.notificationChannelIds).toEqual([]);
    });
  });

  describe("enable()", () => {
    it("should set isEnabled to true and state to active", () => {
      const model = new PredictionModel(makeProps({ isEnabled: false, state: "initializing" }));
      model.enable();
      expect(model.isEnabled).toBe(true);
      expect(model.state).toBe("active");
    });
  });

  describe("disable()", () => {
    it("should set isEnabled to false", () => {
      const model = new PredictionModel(makeProps({ isEnabled: true }));
      model.disable();
      expect(model.isEnabled).toBe(false);
    });
  });

  describe("markEvaluated()", () => {
    it("should set lastEvaluatedAt to a recent date", () => {
      const before = new Date();
      const model = new PredictionModel(makeProps({ state: "active" }));
      jest.spyOn(model, "apply").mockImplementation(() => {});
      model.markEvaluated();
      expect(model.lastEvaluatedAt).toBeInstanceOf(Date);
      expect(model.lastEvaluatedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it("should clear errorMessage", () => {
      const model = new PredictionModel(makeProps({ errorMessage: "previous error" }));
      jest.spyOn(model, "apply").mockImplementation(() => {});
      model.markEvaluated();
      expect(model.errorMessage).toBeUndefined();
    });

    it("should transition state from initializing to active", () => {
      const model = new PredictionModel(makeProps({ state: "initializing" }));
      jest.spyOn(model, "apply").mockImplementation(() => {});
      model.markEvaluated();
      expect(model.state).toBe("active");
    });

    it("should not change state when already active", () => {
      const model = new PredictionModel(makeProps({ state: "active" }));
      jest.spyOn(model, "apply").mockImplementation(() => {});
      model.markEvaluated();
      expect(model.state).toBe("active");
    });
  });

  describe("markError()", () => {
    it("should set state to error and store the message", () => {
      const model = new PredictionModel(makeProps());
      model.markError("timeout connecting to data source");
      expect(model.state).toBe("error");
      expect(model.errorMessage).toBe("timeout connecting to data source");
    });
  });

  describe("notifyHighRisk()", () => {
    it("should call apply with a HighRiskPredictedEvent", () => {
      const model = new PredictionModel(makeProps());
      const applySpy = jest.spyOn(model, "apply").mockImplementation(() => {});
      model.notifyHighRisk("pod-abc", "1h", 0.9, 25, "critical", 3600);
      expect(applySpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("update()", () => {
    it("should update provided fields without touching others", () => {
      const model = new PredictionModel(makeProps());
      model.update({ name: "Updated Model", alertThreshold: 0.9 });
      expect(model.name).toBe("Updated Model");
      expect(model.alertThreshold).toBe(0.9);
      expect(model.algorithm).toBe("holt-winters");
    });

    it("should ignore undefined values in changes", () => {
      const model = new PredictionModel(makeProps());
      model.update({ name: undefined });
      expect(model.name).toBe("CPU Failure Predictor");
    });
  });

  describe("toProps()", () => {
    it("should return a shallow copy of props", () => {
      const model = new PredictionModel(makeProps());
      const props = model.toProps();
      expect(props.id).toBe("model-001");
      expect(props).not.toBe((model as any).props);
    });
  });
});
