import { Logger } from "@nestjs/common";
import * as https from "https";
import * as http from "http";
import * as tls from "tls";
import * as dns from "dns/promises";
import { URL } from "url";
import { APP_VERSION } from "@/shared/app-version";
import { monitorTargetLookup } from "@/shared/tenant-target-guard";
import {
  Monitor,
  MonitorType,
  HttpMethod,
  HttpConfig,
} from "../../domain/aggregates/Monitor";
import {
  CheckStatus,
  CheckTiming,
  SslInfo,
} from "../../domain/aggregates/UptimeCheck";

export interface CheckResult {
  status: CheckStatus;
  statusCode?: number;
  responseTime: number;
  timing?: CheckTiming;
  message?: string;
  error?: string;
  /**
   * Stable machine-readable error/outcome code for the check, independent of the
   * human-readable `error`/`message`. Lets the UI and the AI assistant group and
   * reason about failures by cause, e.g. `ECONNREFUSED`, `ETIMEDOUT`, `ENOTFOUND`,
   * `HTTP_500`, `SSL_EXPIRED`, `SSL_EXPIRING`, `ERR_INVALID_URL`. Omitted on success.
   */
  errorCode?: string;
  sslInfo?: SslInfo;
  responseHeaders?: Record<string, string>;
  ipAddress?: string;
}

export class HttpChecker {
  private static readonly logger = new Logger(HttpChecker.name);

  static async check(monitor: Monitor): Promise<CheckResult> {
    const type = monitor.type;

    switch (type) {
      case MonitorType.HTTP:
      case MonitorType.HTTPS:
      case MonitorType.KEYWORD:
      case MonitorType.JSON_QUERY:
        return this.performHttpCheck(monitor);
      case MonitorType.TCP:
        return this.performTcpCheck(monitor);
      case MonitorType.PING:
        return this.performPingCheck(monitor);
      case MonitorType.DNS:
        return this.performDnsCheck(monitor);
      case MonitorType.SSL_CERTIFICATE:
        return this.performSslCertificateCheck(monitor);
      default:
        return this.performHttpCheck(monitor);
    }
  }

  private static async performHttpCheck(
    monitor: Monitor,
  ): Promise<CheckResult> {
    const startTime = process.hrtime.bigint();
    const timeoutMs = (monitor.timeout || 30) * 1000;
    const httpConfig = monitor.httpConfig;
    const method = httpConfig?.method || HttpMethod.GET;

    let url: URL;
    try {
      url = new URL(monitor.url);
    } catch {
      return {
        status: CheckStatus.ERROR,
        responseTime: 0,
        error: `Invalid URL: ${monitor.url}`,
        errorCode: "ERR_INVALID_URL",
        message: "URL parsing failed",
      };
    }

    const isHttps = url.protocol === "https:";

    return new Promise<CheckResult>((resolve) => {
      const timings: Partial<CheckTiming> = {};
      let dnsStart: bigint;
      let connectStart: bigint;
      let tlsStart: bigint;
      let responseStart: bigint;

      const requestOptions: http.RequestOptions = {
        method,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        timeout: timeoutMs,
        // Pin+revalidate the resolved IP at dial time against the SSRF blocklist
        // (closes the DNS-rebinding TOCTOU for the plain-HTTP path, which has no agent).
        lookup: monitorTargetLookup,
        headers: {
          "User-Agent": `TelemetryFlow-Uptime/v${APP_VERSION}`,
          ...(httpConfig?.headers || {}),
        },
      };

      if (isHttps) {
        (requestOptions as https.RequestOptions).rejectUnauthorized =
          !httpConfig?.ignoreTlsErrors;
        // Disable keep-alive so every check gets a fresh TLS handshake.
        // This ensures getPeerCertificate() always returns complete cert data
        // (TLS session resumption can return an empty/partial certificate).
        (requestOptions as https.RequestOptions).agent = new https.Agent({
          keepAlive: false,
          rejectUnauthorized: !httpConfig?.ignoreTlsErrors,
          // Re-validate the actually-dialed IP against the SSRF blocklist at
          // connection time (DNS-rebinding TOCTOU mitigation for HTTPS).
          lookup: monitorTargetLookup,
        });
      }

      const transport = isHttps ? https : http;

      // sslInfo is captured in req.on("socket") → "secureConnect" below,
      // which fires during TLS handshake — before any response data arrives.
      let sslInfo: SslInfo | undefined;

      const req = transport.request(requestOptions, (res) => {
        responseStart = process.hrtime.bigint();
        timings.firstByte = Number(responseStart - startTime) / 1e6;

        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));

        res.on("end", () => {
          const endTime = process.hrtime.bigint();
          const totalMs = Number(endTime - startTime) / 1e6;
          timings.contentTransfer = Number(endTime - responseStart) / 1e6;
          timings.total = totalMs;

          const statusCode = res.statusCode || 0;
          const rawAccepted = httpConfig?.acceptedStatusCodes || [
            200, 201, 202, 203, 204, 301, 302, 307, 308,
          ];
          // Support both individual codes (200) and range strings ("200-299")
          const isUp = rawAccepted.some((entry) => {
            if (typeof entry === "number") return entry === statusCode;
            const match = String(entry).match(/^(\d+)-(\d+)$/);
            if (match) {
              return statusCode >= parseInt(match[1], 10) && statusCode <= parseInt(match[2], 10);
            }
            return parseInt(String(entry), 10) === statusCode;
          });

          // Collect response headers
          const responseHeaders: Record<string, string> = {};
          for (const [key, value] of Object.entries(res.headers)) {
            if (typeof value === "string") {
              responseHeaders[key] = value;
            } else if (Array.isArray(value)) {
              responseHeaders[key] = value.join(", ");
            }
          }

          resolve({
            status: isUp ? CheckStatus.SUCCESS : CheckStatus.FAILURE,
            statusCode,
            responseTime: Math.round(totalMs),
            timing: timings as CheckTiming,
            message: isUp
              ? `HTTP ${statusCode} OK`
              : `HTTP ${statusCode} - not in accepted status codes`,
            errorCode: isUp ? undefined : `HTTP_${statusCode}`,
            sslInfo,
            responseHeaders,
            ipAddress: res.socket?.remoteAddress,
          });
        });
      });

      // Capture SSL cert info via secureConnect — fires right after the TLS
      // handshake completes, guaranteed to have full peer certificate data.
      if (isHttps) {
        req.on("socket", (socket) => {
          socket.on("secureConnect", () => {
            try {
              const tlsSocket = socket as tls.TLSSocket;
              const cert = tlsSocket.getPeerCertificate();
              if (cert && cert.valid_to) {
                const validTo = new Date(cert.valid_to);
                const daysUntilExpiry = Math.floor(
                  (validTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
                );
                sslInfo = {
                  valid: tlsSocket.authorized,
                  issuer: Array.isArray(cert.issuer?.O) ? cert.issuer.O[0] : cert.issuer?.O,
                  subject: Array.isArray(cert.subject?.CN) ? cert.subject.CN[0] : cert.subject?.CN,
                  validFrom: cert.valid_from
                    ? new Date(cert.valid_from)
                    : undefined,
                  validTo,
                  daysUntilExpiry,
                  protocol: tlsSocket.getProtocol() || undefined,
                };
              }
            } catch {
              // SSL info extraction is best-effort
            }
          });
        });
      }

      req.on("timeout", () => {
        req.destroy();
        const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
        resolve({
          status: CheckStatus.TIMEOUT,
          responseTime: Math.round(totalMs),
          error: `Request timed out after ${timeoutMs}ms`,
          errorCode: "ETIMEDOUT",
          message: "Connection timed out",
        });
      });

      req.on("error", (err: NodeJS.ErrnoException) => {
        const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
        resolve({
          status: CheckStatus.ERROR,
          responseTime: Math.round(totalMs),
          error: err.message,
          errorCode: err.code || "ECONNERROR",
          message: `Connection error: ${err.code || err.message}`,
        });
      });

      // Send body for POST/PUT/PATCH
      if (httpConfig?.body && ["POST", "PUT", "PATCH"].includes(method)) {
        req.write(httpConfig.body);
      }

      req.end();
    });
  }

  private static async performTcpCheck(monitor: Monitor): Promise<CheckResult> {
    const startTime = process.hrtime.bigint();
    const timeoutMs = (monitor.timeout || 30) * 1000;
    const net = await import("net");

    let url: URL;
    try {
      url = new URL(monitor.url);
    } catch {
      return {
        status: CheckStatus.ERROR,
        responseTime: 0,
        error: `Invalid URL: ${monitor.url}`,
        errorCode: "ERR_INVALID_URL",
      };
    }

    return new Promise<CheckResult>((resolve) => {
      const socket = net.createConnection(
        {
          host: url.hostname,
          port: parseInt(url.port) || 80,
          timeout: timeoutMs,
          // DNS-rebinding TOCTOU mitigation: revalidate dialed IP (TCP probe).
          lookup: monitorTargetLookup,
        },
        () => {
          const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
          socket.destroy();
          resolve({
            status: CheckStatus.SUCCESS,
            responseTime: Math.round(totalMs),
            message: "TCP connection successful",
            ipAddress: socket.remoteAddress,
          });
        },
      );

      socket.on("timeout", () => {
        socket.destroy();
        const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
        resolve({
          status: CheckStatus.TIMEOUT,
          responseTime: Math.round(totalMs),
          error: "TCP connection timed out",
          errorCode: "ETIMEDOUT",
        });
      });

      socket.on("error", (err) => {
        const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
        resolve({
          status: CheckStatus.ERROR,
          responseTime: Math.round(totalMs),
          error: err.message,
          errorCode: (err as NodeJS.ErrnoException).code || "ECONNERROR",
        });
      });
    });
  }

  private static async performPingCheck(
    monitor: Monitor,
  ): Promise<CheckResult> {
    // Fallback to HTTP HEAD for ping-style check
    return this.performHttpCheck(monitor);
  }

  /**
   * DNS lookup check: resolve the monitor's hostname using Node.js dns module.
   * The monitor URL is used as the hostname (e.g. "example.com" or "https://example.com").
   * dnsConfig.recordType determines the DNS record type queried.
   * Returns SUCCESS when at least one record resolves, FAILURE on NXDOMAIN/timeout.
   */
  private static async performDnsCheck(
    monitor: Monitor,
  ): Promise<CheckResult> {
    const startTime = process.hrtime.bigint();
    const timeoutMs = (monitor.timeout || 10) * 1000;

    let hostname: string;
    try {
      hostname = monitor.url.startsWith("http")
        ? new URL(monitor.url).hostname
        : monitor.url;
    } catch {
      hostname = monitor.url;
    }

    const recordType = (monitor as any).dnsConfig?.recordType ?? "A";

    const timeoutId = setTimeout(() => {}, timeoutMs);

    try {
      const resolver = new dns.Resolver();
      resolver.setServers(["8.8.8.8", "8.8.4.4"]);

      let records: string[] = [];
      switch (recordType.toUpperCase()) {
        case "A":
          records = await resolver.resolve4(hostname);
          break;
        case "AAAA":
          records = await resolver.resolve6(hostname);
          break;
        case "CNAME":
          records = await resolver.resolveCname(hostname);
          break;
        case "MX": {
          const mxRecords = await resolver.resolveMx(hostname);
          records = mxRecords.map((r) => r.exchange);
          break;
        }
        case "TXT": {
          const txtRecords = await resolver.resolveTxt(hostname);
          records = txtRecords.map((r) => r.join(""));
          break;
        }
        case "NS":
          records = await resolver.resolveNs(hostname);
          break;
        case "PTR":
          records = await resolver.resolvePtr(hostname);
          break;
        default:
          records = await resolver.resolve4(hostname);
      }

      const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
      clearTimeout(timeoutId);

      if (records.length === 0) {
        return {
          status: CheckStatus.FAILURE,
          responseTime: Math.round(totalMs),
          message: `DNS ${recordType} query returned no records for ${hostname}`,
          errorCode: "DNS_NO_RECORDS",
        };
      }

      return {
        status: CheckStatus.SUCCESS,
        responseTime: Math.round(totalMs),
        message: `DNS ${recordType} resolved ${records.length} record(s) for ${hostname}`,
      };
    } catch (err: any) {
      const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
      clearTimeout(timeoutId);

      const isNxDomain = err.code === "ENOTFOUND" || err.code === "ENODATA";
      return {
        status: isNxDomain ? CheckStatus.FAILURE : CheckStatus.ERROR,
        responseTime: Math.round(totalMs),
        error: err.message,
        errorCode: err.code || (isNxDomain ? "ENOTFOUND" : "DNS_ERROR"),
      };
    }
  }

  /**
   * SSL certificate expiry check: opens a TLS connection to the monitor's host
   * and inspects the certificate's valid_to date. Returns FAILURE when the cert
   * expires within sslConfig.expiryThresholdDays (default 30 days).
   */
  private static async performSslCertificateCheck(
    monitor: Monitor,
  ): Promise<CheckResult> {
    const startTime = process.hrtime.bigint();
    const timeoutMs = (monitor.timeout || 30) * 1000;
    const thresholdDays = monitor.sslConfig?.expiryDaysWarning ?? 30;

    let hostname: string;
    let port = 443;
    try {
      const parsed = new URL(
        monitor.url.startsWith("http") ? monitor.url : `https://${monitor.url}`,
      );
      hostname = parsed.hostname;
      port = parsed.port ? parseInt(parsed.port, 10) : 443;
    } catch {
      hostname = monitor.url;
    }

    return new Promise<CheckResult>((resolve) => {
      const timer = setTimeout(() => {
        socket.destroy();
        resolve({
          status: CheckStatus.TIMEOUT,
          responseTime: timeoutMs,
          error: `SSL certificate check timed out after ${monitor.timeout || 30}s`,
          errorCode: "ETIMEDOUT",
        });
      }, timeoutMs);

      const socket = tls.connect(
        {
          host: hostname,
          port,
          servername: hostname,
          rejectUnauthorized: false,
          // DNS-rebinding TOCTOU mitigation: revalidate dialed IP (SSL probe).
          lookup: monitorTargetLookup,
        },
        () => {
          const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
          clearTimeout(timer);

          const cert = socket.getPeerCertificate();
          socket.destroy();

          if (!cert || !cert.valid_to) {
            resolve({
              status: CheckStatus.FAILURE,
              responseTime: Math.round(totalMs),
              message: "Unable to retrieve SSL certificate",
              errorCode: "SSL_NO_CERT",
            });
            return;
          }

          const expiresAt = new Date(cert.valid_to);
          const daysUntilExpiry = Math.floor(
            (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
          );

          const sslInfo: SslInfo = {
            issuer: cert.issuer?.O ?? cert.issuer?.CN ?? "Unknown",
            subject: cert.subject?.CN ?? hostname,
            validFrom: new Date(cert.valid_from),
            validTo: expiresAt,
            daysUntilExpiry,
            valid: daysUntilExpiry > 0,
          };

          if (daysUntilExpiry <= 0) {
            resolve({
              status: CheckStatus.FAILURE,
              responseTime: Math.round(totalMs),
              message: `SSL certificate for ${hostname} has expired`,
              errorCode: "SSL_EXPIRED",
              sslInfo,
            });
          } else if (daysUntilExpiry <= thresholdDays) {
            resolve({
              status: CheckStatus.FAILURE,
              responseTime: Math.round(totalMs),
              message: `SSL certificate for ${hostname} expires in ${daysUntilExpiry} days (threshold: ${thresholdDays} days)`,
              errorCode: "SSL_EXPIRING",
              sslInfo,
            });
          } else {
            resolve({
              status: CheckStatus.SUCCESS,
              responseTime: Math.round(totalMs),
              message: `SSL certificate valid for ${daysUntilExpiry} more days`,
              sslInfo,
            });
          }
        },
      );

      socket.on("error", (err) => {
        const totalMs = Number(process.hrtime.bigint() - startTime) / 1e6;
        clearTimeout(timer);
        resolve({
          status: CheckStatus.ERROR,
          responseTime: Math.round(totalMs),
          error: err.message,
          errorCode: (err as NodeJS.ErrnoException).code || "SSL_ERROR",
        });
      });
    });
  }
}
