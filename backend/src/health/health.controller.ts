import { Controller, Get } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { readFileSync } from "fs";
import { join } from "path";
import { Public } from "@/shared/security/route-security";

@ApiTags("Health")
@Controller()
export class HealthController {
  private appVersion: string;
  private buildTime: string;

  constructor() {
    try {
      const packageJson = JSON.parse(
        readFileSync(join(__dirname, "../../package.json"), "utf8"),
      );
      this.appVersion = packageJson.version || "1.0.0";
      this.buildTime = new Date().toISOString();
    } catch (_error) {
      this.appVersion = "1.0.0";
      this.buildTime = new Date().toISOString();
    }
  }

  @Public("liveness, version and scrape endpoints")
  @Get("health")
  @ApiOperation({ summary: "System health status" })
  @ApiResponse({ status: 200, description: "Application is healthy" })
  health() {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      service: "telemetryflow-platform",
      version: this.appVersion,
    };
  }

  @Public("liveness, version and scrape endpoints")
  @Get("version")
  @ApiOperation({ summary: "Version and build information" })
  @ApiResponse({ status: 200, description: "Version information" })
  getVersion() {
    return {
      version: this.appVersion,
      buildTime: this.buildTime,
      service: "TelemetryFlow Platform",
      description: "IAM Module with 5-Tier RBAC",
      author: "Telemetri Data Indonesia",
      license: "Apache-2.0",
    };
  }

  @Public("liveness, version and scrape endpoints")
  @Get("metrics")
  @ApiOperation({ summary: "OpenTelemetry metrics information" })
  @ApiResponse({ status: 200, description: "Metrics export information" })
  async metrics() {
    // Anonymous endpoint: report whether export is on, not where it goes.
    const otelEnabled = process.env.OTEL_ENABLED === "true";

    return {
      status: otelEnabled ? "enabled" : "disabled",
      exporter: "OTLP",
      exportInterval: "60s",
      message: otelEnabled
        ? "Metrics are automatically exported to OTEL Collector."
        : "OpenTelemetry is disabled. Set OTEL_ENABLED=true to enable metrics export.",
    };
  }
}
