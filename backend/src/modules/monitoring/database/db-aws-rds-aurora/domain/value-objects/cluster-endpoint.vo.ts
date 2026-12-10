import { DomainError } from "@/shared/errors";
export class ClusterEndpoint {
  constructor(
    public readonly host: string,
    public readonly port: number = 3306,
  ) {}

  toString(): string {
    return `${this.host}:${this.port}`;
  }

  equals(other: ClusterEndpoint): boolean {
    return this.host === other.host && this.port === other.port;
  }

  static fromString(s: string): ClusterEndpoint {
    const parts = s.split(":");
    const host = parts[0];
    const port = parts.length > 1 ? parseInt(parts[1], 10) : 3306;
    if (!host) {
      throw new DomainError(`Invalid endpoint format: missing host in "${s}"`, "INVALID_CLUSTER_ENDPOINT");
    }
    if (isNaN(port) || port < 1 || port > 65535) {
      throw new DomainError(
        `Invalid endpoint format: invalid port in "${s}"`,
        "INVALID_CLUSTER_ENDPOINT",
      );
    }
    return new ClusterEndpoint(host, port);
  }
}
