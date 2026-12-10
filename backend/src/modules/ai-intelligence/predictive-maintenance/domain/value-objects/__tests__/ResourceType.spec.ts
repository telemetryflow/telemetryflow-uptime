import { RESOURCE_TYPES, type ResourceType } from "../ResourceType";

describe("ResourceType", () => {
  it("should export all six resource types", () => {
    expect(RESOURCE_TYPES).toHaveLength(6);
  });

  it("should include cpu", () => {
    expect(RESOURCE_TYPES).toContain("cpu");
  });

  it("should include memory", () => {
    expect(RESOURCE_TYPES).toContain("memory");
  });

  it("should include disk", () => {
    expect(RESOURCE_TYPES).toContain("disk");
  });

  it("should include network", () => {
    expect(RESOURCE_TYPES).toContain("network");
  });

  it("should include pod", () => {
    expect(RESOURCE_TYPES).toContain("pod");
  });

  it("should include node", () => {
    expect(RESOURCE_TYPES).toContain("node");
  });

  it("should accept valid ResourceType assignment at compile-time", () => {
    const type: ResourceType = "cpu";
    expect(RESOURCE_TYPES.includes(type)).toBe(true);
  });
});
