export enum ServiceType {
  API = "api",
  DATABASE = "database",
  CACHE = "cache",
  QUEUE = "queue",
  EXTERNAL = "external",
  FRONTEND = "frontend",
  BACKEND = "backend",
  MICROSERVICE = "microservice",
}

export enum ServiceStatus {
  HEALTHY = "healthy",
  DEGRADED = "degraded",
  DOWN = "down",
  UNKNOWN = "unknown",
}

export interface Service {
  id: string;
  name: string;
  type: ServiceType;
  status: ServiceStatus;
  version?: string;
  description?: string;
  endpoint?: string;
  namespace?: string;
  environment?: string;
  tags: string[];
  metadata?: Record<string, unknown>;
  organizationId: string;
  workspaceId?: string;
  createdAt: Date;
  updatedAt: Date;
}
