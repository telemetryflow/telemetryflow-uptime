import { Logger } from "@nestjs/common";
import { ServerCredentials } from "@grpc/grpc-js";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { buildOtlpGrpcOptions } from "../otlp-grpc.options";

/**
 * The native OTLP/gRPC receiver must choose one of three startup behaviours from
 * its TLS configuration — and critically must NOT crash the whole backend when
 * it is enabled but unconfigured (a gRPC-only misconfig):
 *   1. cert + key present      → build real TLS GrpcOptions (gRPC+TLS on)
 *   2. OTLP_GRPC_INSECURE=true  → build plaintext GrpcOptions (local dev only)
 *   3. neither                  → return null (graceful skip) + prominent warn,
 *                                 NEVER serving plaintext implicitly.
 *   4. cert/key path CONFIGURED but file MISSING on disk (secret not mounted)
 *      → return null (graceful skip) + prominent warn, NEVER throwing — a
 *        gRPC-only TLS misconfiguration must not crash-loop the backend.
 */
describe("otlp-grpc.options buildOtlpGrpcOptions", () => {
  const ORIGINAL_ENV = { ...process.env };
  let logger: Logger;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    logger = new Logger("otlp-grpc.options.spec");
    warnSpy = jest.spyOn(logger, "warn").mockImplementation(() => undefined);
    jest.spyOn(logger, "log").mockImplementation(() => undefined);
    delete process.env.OTLP_GRPC_TLS_CERT;
    delete process.env.OTLP_GRPC_TLS_KEY;
    delete process.env.OTLP_GRPC_TLS_CA;
    delete process.env.OTLP_GRPC_INSECURE;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.restoreAllMocks();
  });

  it("returns null (graceful skip) and warns when enabled but no TLS material and not insecure", () => {
    const opts = buildOtlpGrpcOptions(logger);

    expect(opts).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const msg = String(warnSpy.mock.calls[0][0]);
    expect(msg).toMatch(/no TLS material/i);
    expect(msg).toMatch(/HTTP OTLP ingest/i);
    // Must advertise the enable paths, never imply it served plaintext.
    expect(msg).toMatch(/OTLP_GRPC_TLS_CERT/);
    expect(msg).toMatch(/OTLP_GRPC_INSECURE=true/);
  });

  it("returns null (graceful skip) and warns when a cert/key path is configured but the file is missing on disk", () => {
    // The TLS secret isn't mounted yet (or cert-manager hasn't issued it): the
    // paths point at files that don't exist. This MUST NOT throw/crash-loop.
    process.env.OTLP_GRPC_TLS_CERT = join(
      tmpdir(),
      "does-not-exist-otlp-grpc.crt",
    );
    process.env.OTLP_GRPC_TLS_KEY = join(
      tmpdir(),
      "does-not-exist-otlp-grpc.key",
    );

    const opts = buildOtlpGrpcOptions(logger);

    expect(opts).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const msg = String(warnSpy.mock.calls[0][0]);
    expect(msg).toMatch(/not found/i);
    expect(msg).toMatch(/HTTP OTLP ingest/i);
    // Advertises the configured paths and never implies it served plaintext.
    expect(msg).toMatch(/does-not-exist-otlp-grpc\.crt/);
    expect(msg).toMatch(/plaintext implicitly/i);
  });

  it("honours the explicit OTLP_GRPC_INSECURE=true opt-in even when a cert path is configured but missing", () => {
    process.env.OTLP_GRPC_TLS_CERT = join(tmpdir(), "missing-otlp-grpc.crt");
    process.env.OTLP_GRPC_TLS_KEY = join(tmpdir(), "missing-otlp-grpc.key");
    process.env.OTLP_GRPC_INSECURE = "true";

    const opts = buildOtlpGrpcOptions(logger);

    expect(opts).not.toBeNull();
    expect(opts?.options?.url).toContain(":4317");
    const msg = String(warnSpy.mock.calls[0][0]);
    expect(msg).toMatch(/INSECURE/i);
  });

  it("builds plaintext gRPC options only with the explicit OTLP_GRPC_INSECURE=true opt-in", () => {
    process.env.OTLP_GRPC_INSECURE = "true";

    const opts = buildOtlpGrpcOptions(logger);

    expect(opts).not.toBeNull();
    expect(opts?.transport).toBeDefined();
    expect(opts?.options?.url).toContain(":4317");
  });

  it("builds TLS gRPC options when cert + key are configured", () => {
    const dir = mkdtempSync(join(tmpdir(), "otlp-grpc-tls-"));
    const certPath = join(dir, "tls.crt");
    const keyPath = join(dir, "tls.key");
    writeFileSync(certPath, "dummy-cert-pem");
    writeFileSync(keyPath, "dummy-key-pem");
    process.env.OTLP_GRPC_TLS_CERT = certPath;
    process.env.OTLP_GRPC_TLS_KEY = keyPath;
    // Stub createSsl so the test does not need a real/valid PEM pair.
    const sslSpy = jest
      .spyOn(ServerCredentials, "createSsl")
      .mockReturnValue({} as unknown as ServerCredentials);

    const opts = buildOtlpGrpcOptions(logger);

    expect(opts).not.toBeNull();
    expect(sslSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
