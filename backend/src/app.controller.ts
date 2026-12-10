import { Controller, Get } from '@nestjs/common';
import { Public } from "@/shared/security/route-security";

@Controller()
export class AppController {
  @Public("liveness, version and scrape endpoints")
  @Get()
  getRoot() {
    return {
      name: 'TelemetryFlow Platform',
      version: '1.0.0',
      description: 'Backend-only application with IAM module',
      endpoints: {
        api: '/api',
        health: '/health',
        version: '/version',
        metrics: '/metrics',
      },
    };
  }

  @Public("liveness, version and scrape endpoints")
  @Get('version')
  getVersion() {
    return {
      name: 'TelemetryFlow Platform',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    };
  }
}
