export interface CollectionConfig {
  snmpEnabled: boolean;
  pingEnabled: boolean;
  pollIntervalSeconds: number;
  [key: string]: unknown;
}

export function defaultCollectionConfig(): CollectionConfig {
  return {
    snmpEnabled: true,
    pingEnabled: true,
    pollIntervalSeconds: 60,
  };
}
