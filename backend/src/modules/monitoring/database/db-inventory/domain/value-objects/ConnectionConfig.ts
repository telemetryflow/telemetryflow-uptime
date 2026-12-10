export interface ConnectionConfig {
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  ssl?: boolean;
  sslMode?: string;
  /**
   * SECURITY opt-in: when true, accept self-signed / unverifiable TLS
   * certificates for THIS instance (rejectUnauthorized:false). Defaults to
   * false — the server certificate is verified unless an operator explicitly
   * opts a specific internal instance out.
   */
  sslAllowSelfSigned?: boolean;
  authMechanism?: string;
  authSource?: string;
  connectionString?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  roleArn?: string;
  apiKey?: string;
  apiSecret?: string;
  filePath?: string;
  [key: string]: unknown;
}

export const ConnectionConfigFactory = {
  forType: (type: string, config: Record<string, unknown>): ConnectionConfig =>
    config as ConnectionConfig,
};
