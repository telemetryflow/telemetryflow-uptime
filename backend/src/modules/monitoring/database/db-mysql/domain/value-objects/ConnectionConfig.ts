import { DomainError } from '@/shared/errors';
export class ConnectionConfig {
  constructor(
    public readonly host: string,
    public readonly port: number,
    public readonly tlsEnabled: boolean = false,
    public readonly databaseName?: string,
  ) {
    if (!host) throw new DomainError('Host is required', 'CONNECTION_HOST_REQUIRED');
    if (port < 1 || port > 65535) throw new DomainError('Port must be between 1 and 65535', 'INVALID_CONNECTION_PORT');
  }
}
