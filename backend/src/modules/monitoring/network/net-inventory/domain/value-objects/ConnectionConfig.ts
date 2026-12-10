export interface ConnectionConfig {
  protocol?: string;
  port?: number;
  credentials?: Record<string, unknown>;
  [key: string]: unknown;
}
