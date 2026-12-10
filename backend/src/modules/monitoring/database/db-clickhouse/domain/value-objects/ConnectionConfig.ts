import { DomainError } from "@/shared/errors";
const HOSTNAME_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const IP_REGEX = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/;

export class ConnectionConfig {
  constructor(
    public readonly host: string,
    public readonly httpPort: number = 8123,
    public readonly nativePort: number = 9000,
    public readonly clusterName?: string,
  ) {
    if (!host || typeof host !== "string") throw new DomainError("Host is required", "CONNECTION_HOST_REQUIRED");
    const trimmed = host.trim();
    if (!HOSTNAME_REGEX.test(trimmed) && !IP_REGEX.test(trimmed)) {
      throw new DomainError("Host must be a valid hostname or IP address", "INVALID_CONNECTION_HOST");
    }
    this.host = trimmed;
    if (!Number.isInteger(httpPort) || httpPort < 1 || httpPort > 65535)
      throw new DomainError("HTTP port must be an integer between 1 and 65535", "INVALID_CONNECTION_PORT");
    if (!Number.isInteger(nativePort) || nativePort < 1 || nativePort > 65535)
      throw new DomainError("Native port must be an integer between 1 and 65535", "INVALID_CONNECTION_PORT");
  }
}
