import { PredictionModelId } from "../PredictionModelId";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("PredictionModelId", () => {
  it("should create with a valid UUID string", () => {
    const id = new PredictionModelId(VALID_UUID);
    expect(id.value).toBe(VALID_UUID);
  });

  it("should throw when constructed with an empty string", () => {
    expect(() => new PredictionModelId("")).toThrow(
      "PredictionModelId cannot be empty",
    );
  });

  it("should return true for equals when values match", () => {
    const a = new PredictionModelId(VALID_UUID);
    const b = new PredictionModelId(VALID_UUID);
    expect(a.equals(b)).toBe(true);
  });

  it("should return false for equals when values differ", () => {
    const a = new PredictionModelId(VALID_UUID);
    const b = new PredictionModelId("different-id");
    expect(a.equals(b)).toBe(false);
  });

  it("should return the value from toString()", () => {
    const id = new PredictionModelId(VALID_UUID);
    expect(id.toString()).toBe(VALID_UUID);
  });

  it("should preserve arbitrary non-empty string values", () => {
    const id = new PredictionModelId("model-abc-123");
    expect(id.value).toBe("model-abc-123");
  });
});
