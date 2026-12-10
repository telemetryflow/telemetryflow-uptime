export { SyncDynamoDBTablesHandler } from './SyncDynamoDBTables.handler';
export { CollectDynamoDBMetricsHandler } from './CollectDynamoDBMetrics.handler';
export { CollectDynamoDBMetadataHandler } from './CollectDynamoDBMetadata.handler';
export { EvaluateDynamoDBAlertsHandler } from './EvaluateDynamoDBAlerts.handler';
export { CreateDynamoDBAlertRuleHandler } from './CreateDynamoDBAlertRule.handler';

// Re-export command and query classes for convenience
export * from '../commands';
export * from '../queries';
