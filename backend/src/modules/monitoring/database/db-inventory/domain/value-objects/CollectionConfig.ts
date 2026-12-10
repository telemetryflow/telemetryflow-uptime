export interface CollectionConfig {
  collectionIntervalSeconds: number;
  queryAnalyticsEnabled: boolean;
  schemaMonitoringEnabled: boolean;
  includeDatabases: string[];
  excludeDatabases: string[];
  typeSpecificToggles: Record<string, boolean>;
}

export const defaultCollectionConfig = (): CollectionConfig => ({
  collectionIntervalSeconds: 30,
  queryAnalyticsEnabled: false,
  schemaMonitoringEnabled: false,
  includeDatabases: [],
  excludeDatabases: [],
  typeSpecificToggles: {},
});
