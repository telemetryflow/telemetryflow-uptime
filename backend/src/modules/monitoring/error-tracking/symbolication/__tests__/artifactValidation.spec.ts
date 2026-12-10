import { BadRequestException } from "@nestjs/common";
import {
  decodeArtifactContent,
  isArtifactKind,
} from "../artifactValidation";

describe("isArtifactKind", () => {
  it("accepts known kinds", () => {
    expect(isArtifactKind("sourcemap")).toBe(true);
    expect(isArtifactKind("proguard")).toBe(true);
    expect(isArtifactKind("dsym")).toBe(true);
  });
  it("rejects unknown kinds", () => {
    expect(isArtifactKind("exe")).toBe(false);
    expect(isArtifactKind("")).toBe(false);
  });
});

describe("decodeArtifactContent", () => {
  it("decodes valid base64 to the original bytes", () => {
    // Arrange
    const original = Buffer.from('{"version":3}', "utf8");
    const b64 = original.toString("base64");
    // Act
    const out = decodeArtifactContent(b64);
    // Assert
    expect(out.toString("utf8")).toBe('{"version":3}');
  });

  it("tolerates whitespace/newlines in the base64", () => {
    const b64 = Buffer.from("hello world", "utf8").toString("base64");
    const withBreaks = b64.slice(0, 2) + "\n " + b64.slice(2);
    expect(decodeArtifactContent(withBreaks).toString("utf8")).toBe("hello world");
  });

  it("rejects empty content", () => {
    expect(() => decodeArtifactContent("")).toThrow(BadRequestException);
    expect(() => decodeArtifactContent("   ")).toThrow(BadRequestException);
  });

  it("rejects invalid base64", () => {
    expect(() => decodeArtifactContent("not valid base64 !!!")).toThrow(BadRequestException);
  });

  it("rejects content over the size cap", () => {
    const big = Buffer.alloc(2048, 0x41).toString("base64");
    expect(() => decodeArtifactContent(big, 1024)).toThrow(BadRequestException);
  });

  it("accepts content exactly at the cap", () => {
    const exact = Buffer.alloc(1024, 0x41).toString("base64");
    expect(decodeArtifactContent(exact, 1024).length).toBe(1024);
  });
});
