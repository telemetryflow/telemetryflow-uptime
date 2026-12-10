import { sanitizeFilename } from "./sanitizeFilename";

describe("sanitizeFilename", () => {
  it("keeps a normal flare filename", () => {
    expect(sanitizeFilename("tfo-agent-flare-host-20261205.zip")).toBe(
      "tfo-agent-flare-host-20261205.zip",
    );
  });

  it("strips directory components (no path traversal in the header)", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("/abs/path/flare.zip")).toBe("flare.zip");
  });

  it("replaces unsafe characters (CR/LF/quotes cannot be injected)", () => {
    expect(sanitizeFilename('a"b\r\n.zip')).toBe("a_b__.zip");
  });

  it("drops leading dots", () => {
    expect(sanitizeFilename("...hidden.zip")).toBe("hidden.zip");
  });

  it("falls back when empty or nullish", () => {
    expect(sanitizeFilename("")).toBe("flare.zip");
    expect(sanitizeFilename(null)).toBe("flare.zip");
    expect(sanitizeFilename(undefined)).toBe("flare.zip");
  });

  it("caps the length", () => {
    const long = "a".repeat(300) + ".zip";
    expect(sanitizeFilename(long).length).toBeLessThanOrEqual(128);
  });
});
