import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';

import { FirewallDeviceEntity } from './infrastructure/persistence/entities/FirewallDevice.entity';
import { FirewallCredentialEntity } from './infrastructure/persistence/entities/FirewallCredential.entity';
import { FirewallRuleEntity } from './infrastructure/persistence/entities/FirewallRule.entity';

import { FirewallRepository } from './infrastructure/persistence/repositories/FirewallRepository';
import { FIREWALL_REPOSITORY } from './domain/repositories/IFirewallRepository';

import { FirewallQueryHandlers } from './application/handlers';
import { FirewallAlertEventHandlers } from './application/event-handlers/FirewallAlert.handlers';
import { RuleAnalyticsService } from './application/services/RuleAnalyticsService';

import { ThreatIngestionService } from './infrastructure/services/ThreatIngestionService';
import { SessionIngestionService } from './infrastructure/services/SessionIngestionService';
import { RuleHitIngestionService } from './infrastructure/services/RuleHitIngestionService';

import { FirewallController } from './presentation/controllers/Firewall.controller';
import { AlertingModule } from '@/modules/alerting/alerting.module';
// Reuse the vetted AES-256-GCM credential crypto service (no hand-rolled crypto).
import { CredentialEncryptionService } from '@/modules/monitoring/database/db-inventory/application/services/CredentialEncryption.service';

@Module({
  imports: [
    CqrsModule,
    AlertingModule, // provides ALERT_INSTANCE_REPOSITORY for the firewall→alert bridge
    TypeOrmModule.forFeature([
      FirewallDeviceEntity,
      FirewallCredentialEntity,
      FirewallRuleEntity,
    ]),
  ],
  controllers: [FirewallController],
  providers: [
    { provide: FIREWALL_REPOSITORY, useClass: FirewallRepository },
    FirewallRepository,
    RuleAnalyticsService,
    ThreatIngestionService,
    SessionIngestionService,
    RuleHitIngestionService,
    CredentialEncryptionService,
    ...FirewallQueryHandlers,
    ...FirewallAlertEventHandlers,
  ],
  exports: [FIREWALL_REPOSITORY, FirewallRepository, RuleAnalyticsService],
})
export class FirewallModule {}
