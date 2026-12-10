export enum ProviderEnum {
  SELF_HOSTED = 'self-hosted',
  AWS_RDS = 'aws-rds',
  AWS_AURORA = 'aws-aurora',
  AWS_DYNAMODB = 'aws-dynamodb',
  AZURE_SQL = 'azure-sql',
  AZURE_MANAGED = 'azure-managed-instance',
  AZURE_COSMOS = 'azure-cosmosdb',
  MONGODB_ATLAS = 'mongodb-atlas',
  GCP_CLOUDSQL = 'gcp-cloudsql',
  GCP_ALLOYDB = 'gcp-alloydb',
  DOCKER = 'docker',
  KUBERNETES = 'kubernetes',
  OTHER = 'other',
}

export type Provider = ProviderEnum;
