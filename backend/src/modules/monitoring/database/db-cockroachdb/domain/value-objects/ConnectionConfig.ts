export class ConnectionConfig {
  constructor(
    public readonly host: string,
    public readonly sqlPort: number = 26257,
    public readonly adminPort: number = 8080,
    public readonly clusterName?: string,
    public readonly tlsEnabled: boolean = false,
  ) {}
}
