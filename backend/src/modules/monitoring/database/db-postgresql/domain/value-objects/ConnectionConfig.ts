import { DomainError } from '@/shared/errors';
/**
 * ConnectionConfig Value Object
 *
 * Encapsulates all connection parameters for a PostgreSQL database instance.
 * Passwords are stored encrypted and redacted in safe serialization.
 */

export type SSLMode = 'disable' | 'require' | 'verify-ca' | 'verify-full';

export interface ConnectionConfigProps {
  host: string;
  port: number;
  username: string;
  encryptedPassword?: string;
  databaseName?: string;
  tlsEnabled: boolean;
  sslMode?: SSLMode;
  tlsCaCert?: string;
  tlsClientCert?: string;
  tlsClientKey?: string;
  connectTimeoutSeconds?: number;
  maxPoolSize?: number;
}

export class ConnectionConfig {
  readonly host: string;
  readonly port: number;
  readonly username: string;
  readonly encryptedPassword?: string;
  readonly databaseName?: string;
  readonly tlsEnabled: boolean;
  readonly sslMode?: SSLMode;
  readonly tlsCaCert?: string;
  readonly tlsClientCert?: string;
  readonly tlsClientKey?: string;
  readonly connectTimeoutSeconds: number;
  readonly maxPoolSize: number;

  constructor(props: ConnectionConfigProps) {
    if (!props.host || props.host.trim().length === 0) {
      throw new DomainError('ConnectionConfig host is required', 'CONNECTION_HOST_REQUIRED');
    }
    if (!props.port || props.port < 1 || props.port > 65535) {
      throw new DomainError('ConnectionConfig port must be between 1 and 65535', 'INVALID_CONNECTION_PORT');
    }
    if (!props.username || props.username.trim().length === 0) {
      throw new DomainError('ConnectionConfig username is required', 'CONNECTION_USERNAME_REQUIRED');
    }

    this.host = props.host.trim();
    this.port = props.port;
    this.username = props.username.trim();
    this.encryptedPassword = props.encryptedPassword;
    this.databaseName = props.databaseName;
    this.tlsEnabled = props.tlsEnabled ?? false;
    this.sslMode = props.sslMode;
    this.tlsCaCert = props.tlsCaCert;
    this.tlsClientCert = props.tlsClientCert;
    this.tlsClientKey = props.tlsClientKey;
    this.connectTimeoutSeconds = props.connectTimeoutSeconds ?? 10;
    this.maxPoolSize = props.maxPoolSize ?? 5;
  }

  /**
   * Returns a safe representation with the password redacted.
   */
  toSafeJSON(): Record<string, unknown> {
    return {
      host: this.host,
      port: this.port,
      username: this.username,
      encryptedPassword: this.encryptedPassword ? '***' : undefined,
      databaseName: this.databaseName,
      tlsEnabled: this.tlsEnabled,
      sslMode: this.sslMode,
      connectTimeoutSeconds: this.connectTimeoutSeconds,
      maxPoolSize: this.maxPoolSize,
    };
  }

  /**
   * Returns the full config as a plain object (for persistence).
   */
  toObject(): ConnectionConfigProps {
    return {
      host: this.host,
      port: this.port,
      username: this.username,
      encryptedPassword: this.encryptedPassword,
      databaseName: this.databaseName,
      tlsEnabled: this.tlsEnabled,
      sslMode: this.sslMode,
      tlsCaCert: this.tlsCaCert,
      tlsClientCert: this.tlsClientCert,
      tlsClientKey: this.tlsClientKey,
      connectTimeoutSeconds: this.connectTimeoutSeconds,
      maxPoolSize: this.maxPoolSize,
    };
  }

  /**
   * Create a ConnectionConfig from a plain object (e.g. from JSONB column).
   */
  static fromObject(obj: Record<string, unknown>): ConnectionConfig {
    return new ConnectionConfig({
      host: obj.host as string,
      port: obj.port as number,
      username: obj.username as string,
      encryptedPassword: obj.encryptedPassword as string | undefined,
      databaseName: obj.databaseName as string | undefined,
      tlsEnabled: (obj.tlsEnabled as boolean) ?? false,
      sslMode: obj.sslMode as SSLMode | undefined,
      tlsCaCert: obj.tlsCaCert as string | undefined,
      tlsClientCert: obj.tlsClientCert as string | undefined,
      tlsClientKey: obj.tlsClientKey as string | undefined,
      connectTimeoutSeconds: obj.connectTimeoutSeconds as number | undefined,
      maxPoolSize: obj.maxPoolSize as number | undefined,
    });
  }
}
