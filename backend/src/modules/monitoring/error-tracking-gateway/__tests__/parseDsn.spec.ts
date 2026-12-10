import { parseDsn } from "../dsn/parseDsn";

describe("parseDsn", () => {
  it("parses a valid DSN", () => {
    const r = parseDsn("https://abc123def456@o1.ingest.example.com/42");
    expect(r).toEqual({
      publicKey: "abc123def456",
      host: "o1.ingest.example.com",
      projectId: "42",
      path: "",
    });
  });

  it("captures a path prefix before the numeric project id", () => {
    const r = parseDsn("https://key9@sentry.example.com/api/7");
    expect(r?.projectId).toBe("7");
    expect(r?.path).toBe("api");
  });

  it("returns null when the public key is missing", () => {
    expect(parseDsn("https://sentry.example.com/42")).toBeNull();
  });

  it("returns null on a bad scheme", () => {
    expect(parseDsn("ftp://key@host/42")).toBeNull();
  });

  it("returns null when the project id is not numeric", () => {
    expect(parseDsn("https://key@host/not-a-number")).toBeNull();
  });

  it("returns null on garbage input", () => {
    expect(parseDsn("")).toBeNull();
    expect(parseDsn("not a url")).toBeNull();
  });
});
