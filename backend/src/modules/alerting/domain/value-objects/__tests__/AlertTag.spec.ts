import {
  AlertTag,
  AlertTagCategory,
} from "../AlertTag";

describe("AlertTag", () => {
  describe("create()", () => {
    it("should create a tag with key and value", () => {
      const tag = AlertTag.create({ key: "provider", value: "prometheus" });
      expect(tag.getKey()).toBe("provider");
      expect(tag.getValue()).toBe("prometheus");
      expect(tag.getCategory()).toBe(AlertTagCategory.CUSTOM);
    });

    it("should create a tag with an explicit category", () => {
      const tag = AlertTag.create({
        key: "env",
        value: "production",
        category: AlertTagCategory.ENVIRONMENT,
      });
      expect(tag.getCategory()).toBe(AlertTagCategory.ENVIRONMENT);
    });

    it("should normalize keys to lowercase and trim", () => {
      const tag = AlertTag.create({ key: "  Service.Name  ", value: "api" });
      expect(tag.getKey()).toBe("service.name");
    });

    it("should trim values", () => {
      const tag = AlertTag.create({ key: "host", value: "  web-01  " });
      expect(tag.getValue()).toBe("web-01");
    });

    it("should throw when key is empty", () => {
      expect(() => AlertTag.create({ key: "", value: "v" })).toThrow();
      expect(() => AlertTag.create({ key: "   ", value: "v" })).toThrow();
    });

    it("should throw when value is empty", () => {
      expect(() => AlertTag.create({ key: "k", value: "" })).toThrow();
      expect(() => AlertTag.create({ key: "k", value: "   " })).toThrow();
    });

    it("should enforce max length on key and value", () => {
      expect(() =>
        AlertTag.create({ key: "x".repeat(101), value: "v" }),
      ).toThrow();
      expect(() =>
        AlertTag.create({ key: "k", value: "x".repeat(501) }),
      ).toThrow();
    });
  });

  describe("toJSON()", () => {
    it("should serialize key/value/category", () => {
      const tag = AlertTag.create({
        key: "region",
        value: "ap-southeast-1",
        category: AlertTagCategory.PROVIDER,
      });
      expect(tag.toJSON()).toEqual({
        key: "region",
        value: "ap-southeast-1",
        category: AlertTagCategory.PROVIDER,
      });
    });
  });

  describe("fromLabel()", () => {
    it("should build a custom tag from a Prometheus-style label pair", () => {
      const tag = AlertTag.fromLabel("job", "node-exporter");
      expect(tag.getKey()).toBe("job");
      expect(tag.getValue()).toBe("node-exporter");
      expect(tag.getCategory()).toBe(AlertTagCategory.CUSTOM);
    });
  });
});

describe("AlertTag collection helpers", () => {
  describe("AlertTag.fromLabels()", () => {
    it("should convert a labels map into an array of tags", () => {
      const tags = AlertTag.fromLabels({
        job: "node",
        host: "web-01",
      });
      expect(tags).toHaveLength(2);
      expect(tags.map((t) => t.getKey()).sort()).toEqual(["host", "job"]);
    });

    it("should return an empty array for an empty map", () => {
      expect(AlertTag.fromLabels({})).toEqual([]);
    });
  });

  describe("AlertTag.toLabels()", () => {
    it("should collapse tags back into a labels map", () => {
      const tags = AlertTag.fromLabels({ job: "node", host: "web-01" });
      expect(AlertTag.toLabels(tags)).toEqual({ job: "node", host: "web-01" });
    });

    it("should overwrite duplicate keys with the last value", () => {
      const tags = [
        AlertTag.create({ key: "k", value: "a" }),
        AlertTag.create({ key: "k", value: "b" }),
      ];
      expect(AlertTag.toLabels(tags)).toEqual({ k: "b" });
    });
  });
});
