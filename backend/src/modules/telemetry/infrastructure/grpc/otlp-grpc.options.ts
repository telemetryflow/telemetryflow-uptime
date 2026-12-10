import { join } from "path";
import { existsSync, readFileSync } from "fs";
import { Logger } from "@nestjs/common";
import { Transport, GrpcOptions } from "@nestjs/microservices";
import { ServerCredentials } from "@grpc/grpc-js";

/**
 * gRPC packages served by the native OTLP receiver — the three standard
 * opentelemetry-proto collector services.
 */
export const OTLP_GRPC_PACKAGES = [
  "opentelemetry.proto.collector.trace.v1",
  "opentelemetry.proto.collector.metrics.v1",
  "opentelemetry.proto.collector.logs.v1",
];

const DEFAULT_OTLP_GRPC_PORT = 4317;
const MAX_MESSAGE_BYTES = 16 * 1024 * 1024; // mirror the 16MB HTTP body ceiling

/**
 * Proto root. The .proto files live under `<this module dir>/proto` in both the
 * ts-node dev tree (src) and the compiled tree (dist) — the build copies them
 * into dist via the proto-asset step (see backend/scripts/copy-proto-assets.js).
 */
function resolveProtoDir(): string {
  return join(__dirname, "proto");
}

/** Whether the native OTLP/gRPC receiver should be started (default: true). */
export function isOtlpGrpcEnabled(): boolean {
  return (process.env.OTLP_GRPC_ENABLED ?? "true").toLowerCase() !== "false";
}

export function getOtlpGrpcUrl(): string {
  const port = parseInt(
    process.env.OTLP_GRPC_PORT || String(DEFAULT_OTLP_GRPC_PORT),
    10,
  );
  const host = process.env.OTLP_GRPC_HOST || "0.0.0.0";
  return `${host}:${port}`;
}

/**
 * Build the NestJS GrpcOptions for the OTLP receiver.
 *
 * TLS is REQUIRED by default (the server presents a certificate; clients verify
 * it). It never silently downgrades to plaintext: plaintext is served ONLY with
 * the explicit dev opt-in OTLP_GRPC_INSECURE=true.
 *
 * If OTLP_GRPC_TLS_CERT/KEY are absent — OR configured but not present on disk
 * (e.g. the TLS secret isn't mounted yet) — and OTLP_GRPC_INSECURE is not set,
 * this returns `null` (a graceful skip) rather than throwing: a gRPC-only
 * misconfiguration must not crash-loop the whole backend (HTTP API + HTTP OTLP
 * ingest stay up). The caller skips connecting the gRPC receiver; a prominent
 * warning is emitted. A MISSING PROTO FILE still throws (that is a build defect,
 * not a runtime config choice, and must stay loud).
 */
export function buildOtlpGrpcOptions(logger: Logger): GrpcOptions | null {
  const url = getOtlpGrpcUrl();
  const protoDir = resolveProtoDir();

  const protoPath = [
    "opentelemetry/proto/collector/trace/v1/trace_service.proto",
    "opentelemetry/proto/collector/metrics/v1/metrics_service.proto",
    "opentelemetry/proto/collector/logs/v1/logs_service.proto",
  ].map((p) => join(protoDir, p));

  for (const p of protoPath) {
    if (!existsSync(p)) {
      throw new Error(
        `OTLP gRPC proto file missing: ${p} — ensure proto assets were copied into the build (backend/scripts/copy-proto-assets.js).`,
      );
    }
  }

  const credentials = buildServerCredentials(logger, url);
  if (!credentials) {
    // Graceful skip: enabled but no TLS material and no explicit insecure
    // opt-in. buildServerCredentials() already emitted the explanatory warning;
    // returning null tells the caller (main.ts) to skip the gRPC receiver
    // without taking down the rest of the backend.
    return null;
  }

  return {
    transport: Transport.GRPC,
    options: {
      url,
      package: OTLP_GRPC_PACKAGES,
      protoPath,
      credentials,
      loader: {
        keepCase: false,
        longs: String,
        enums: Number,
        defaults: true,
        oneofs: true,
        arrays: true,
        includeDirs: [protoDir],
      },
      // OTLP batches can be large; raise the default 4MB gRPC caps to match the
      // 16MB HTTP body ceiling.
      maxReceiveMessageLength: MAX_MESSAGE_BYTES,
      maxSendMessageLength: MAX_MESSAGE_BYTES,
    },
  };
}

/**
 * Build the server TLS credentials. Node/grpc-js negotiates TLS 1.2+ by
 * default (TLS 1.2 is the effective minimum). One-way TLS: the server presents
 * its cert, clients verify it; client auth is via API-key gRPC metadata, so
 * mutual-TLS is not required (an optional CA may still be supplied).
 */
function buildServerCredentials(
  logger: Logger,
  url: string,
): ServerCredentials | null {
  const certPath = process.env.OTLP_GRPC_TLS_CERT;
  const keyPath = process.env.OTLP_GRPC_TLS_KEY;
  const insecure =
    (process.env.OTLP_GRPC_INSECURE || "false").toLowerCase() === "true";

  // Happy path: cert + key both configured AND present on disk → real TLS.
  if (certPath && keyPath && existsSync(certPath) && existsSync(keyPath)) {
    const cert = readFileSync(certPath);
    const key = readFileSync(keyPath);
    const caPath = process.env.OTLP_GRPC_TLS_CA;
    const rootCerts =
      caPath && existsSync(caPath) ? readFileSync(caPath) : null;

    logger.log(`OTLP gRPC: TLS enabled (TLS 1.2+) on ${url}`);
    return ServerCredentials.createSsl(
      rootCerts,
      [{ cert_chain: cert, private_key: key }],
      false, // checkClientCertificate=false — one-way TLS; auth via metadata 
    );
  }

  // A TLS path was configured but the cert/key file is NOT on disk (e.g. the
  // TLS secret isn't mounted yet, or cert-manager hasn't issued it at pod
  // start). This is a gRPC-only misconfiguration — it must NOT crash-loop the
  // whole backend. Distinguish it from the fully-unset case for a clearer log.
  const configuredButMissing = Boolean(certPath || keyPath);

  if (insecure) {
    // Explicit plaintext opt-in wins over a stale/missing cert path so the dev
    // opt-in is never defeated by a leftover env var pointing at nothing.
    logger.warn(
      `OTLP gRPC: INSECURE (plaintext) on ${url} — OTLP_GRPC_INSECURE=true` +
        (configuredButMissing
          ? " (configured OTLP_GRPC_TLS_CERT/KEY not found on disk — serving plaintext per the insecure opt-in). "
          : ". ") +
        "Local development ONLY; set OTLP_GRPC_TLS_CERT/KEY in any shared environment.",
    );
    return ServerCredentials.createInsecure();
  }

  if (configuredButMissing) {
    // Graceful skip (never plaintext): TLS was requested but its material is
    // absent, and there is no insecure opt-in. Do NOT throw — a gRPC-only TLS
    // problem must not take down the HTTP API + HTTP OTLP ingest. Return null
    // so the caller skips only the gRPC receiver.
    logger.warn(
      `OTLP gRPC receiver DISABLED on ${url}: configured TLS material not found ` +
        `on disk (OTLP_GRPC_TLS_CERT=${certPath ?? "<unset>"} / ` +
        `OTLP_GRPC_TLS_KEY=${keyPath ?? "<unset>"}). Not throwing — a gRPC-only ` +
        "TLS misconfiguration must not crash-loop the backend. HTTP OTLP ingest " +
        "(POST /v1|/v2/{metrics,traces,logs}) is UNAFFECTED. Mount the cert/key " +
        "secret at the configured path to enable gRPC ingest, or set " +
        "OTLP_GRPC_INSECURE=true for local development only. Never serving " +
        "plaintext implicitly.",
    );
    return null;
  }

  // Graceful skip (never plaintext): enabled, but no TLS material and no
  // explicit insecure opt-in. Do NOT throw — a gRPC-only misconfiguration must
  // not crash-loop the whole backend (HTTP API + HTTP OTLP ingest). Return null
  // so the caller skips the gRPC receiver; HTTP ingest is unaffected.
  logger.warn(
    `OTLP gRPC receiver DISABLED on ${url}: no TLS material configured ` +
      "(OTLP_GRPC_TLS_CERT / OTLP_GRPC_TLS_KEY unset) and OTLP_GRPC_INSECURE is " +
      "not 'true'. HTTP OTLP ingest (POST /v1|/v2/{metrics,traces,logs}) is " +
      "UNAFFECTED. To enable gRPC ingest set OTLP_GRPC_TLS_CERT + " +
      "OTLP_GRPC_TLS_KEY (recommended), or OTLP_GRPC_INSECURE=true for local " +
      "development only. Never serving plaintext implicitly.",
  );
  return null;
}
