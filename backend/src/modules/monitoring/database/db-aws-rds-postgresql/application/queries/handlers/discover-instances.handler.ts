import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { DiscoverInstancesQuery } from '../discover-instances.query';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsApiService } from '../../../infrastructure/aws/rds-api.service';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';

@QueryHandler(DiscoverInstancesQuery)
export class DiscoverInstancesHandler implements IQueryHandler<DiscoverInstancesQuery> {
  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly rdsApiService: RdsApiService,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(query: DiscoverInstancesQuery) {
    const credential = await this.credentialRepo.findById(query.credentialId);
    if (!credential || credential.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Credential '${query.credentialId}' not found for this organization`,
      );
    }

    const credentialConfig = {
      region: credential.awsRegion,
      accessKeyId: credential.accessKeyId,
      secretAccessKey: this.encryptionService.decrypt(credential.encryptedSecretAccessKey),
      roleArn: credential.roleArn,
      externalId: credential.externalId,
    };

    const awsInstances = await this.rdsApiService.describeInstances(
      credentialConfig,
      { engine: 'postgres' },
    );

    // Get already registered instance identifiers
    const registeredInstances = await this.instanceRepo.findByCredentialId(query.credentialId);
    const registeredIdentifiers = new Set(
      registeredInstances.map((i) => i.dbInstanceIdentifier),
    );

    // Map and filter out already registered
    const candidates = awsInstances
      .filter((i) => !registeredIdentifiers.has(i['DBInstanceIdentifier']))
      .map((i) => ({
        dbInstanceIdentifier: i['DBInstanceIdentifier'],
        engine: i['Engine'],
        engineVersion: i['EngineVersion'],
        dbInstanceClass: i['DBInstanceClass'],
        dbInstanceStatus: i['DBInstanceStatus'],
        allocatedStorage: i['AllocatedStorage'],
        multiAz: i['MultiAZ'],
        availabilityZone: i['AvailabilityZone'],
        endpointAddress: i['Endpoint']?.['Address'],
        endpointPort: i['Endpoint']?.['Port'] ?? 5432,
        storageEncrypted: i['StorageEncrypted'],
        performanceInsightsEnabled: i['PerformanceInsightsEnabled'],
        enhancedMonitoringEnabled: i['EnhancedMonitoring'] ?? false,
        readReplicaSourceIdentifier: i['ReadReplicaSourceDBInstanceIdentifier'],
        isAlreadyRegistered: false,
      }));

    return {
      credentialId: query.credentialId,
      candidates,
      totalCandidates: candidates.length,
    };
  }
}
