import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';

import { EmailService } from './domain/services/EmailService';
import { EmailRendererService } from './domain/services/email/EmailRendererService';
import { AuthEmailService } from './domain/services/email/AuthEmailService';
import { SecurityEmailService } from './domain/services/email/SecurityEmailService';
import { AlertEmailService } from './domain/services/email/AlertEmailService';
import { UptimeEmailService } from './domain/services/email/UptimeEmailService';
import { ReportEmailService } from './domain/services/email/ReportEmailService';
import { BillingEmailService } from './domain/services/email/BillingEmailService';
import {
  EMAIL_PROVIDER,
  SMTPEmailProvider,
} from './infrastructure/providers';
import {
  NotificationLogEntity,
  NotificationTemplateEntity,
  NotificationChannelEntity,
} from './infrastructure/entities';
import {
  NotificationLogRepository,
  NotificationTemplateRepository,
  NotificationChannelRepository,
} from './infrastructure/repositories';
import { NotificationHandlers } from './application/handlers';
import { NotificationController } from './presentation/Notification.controller';
import { ChannelConfigCipher } from './infrastructure/crypto/ChannelConfigCipher';
import { CredentialCipher } from '@/modules/irm/infrastructure/crypto/CredentialCipher';

/**
 * Notification Module
 *
 * Provides email and multi-channel notification services for TelemetryFlow Platform.
 *
 * Channels supported: email (SMTP), Slack, webhook, PagerDuty, Microsoft Teams.
 *
 * Features:
 * - Registration verification, welcome, password-reset, security-alert emails
 * - Alert routing to any registered notification channel
 * - Full CQRS application layer: commands, queries, handlers
 * - REST API: GET/POST/PUT/DELETE /notifications/channels + POST /notifications/send
 * - Notification log for audit trail and delivery tracking
 * - Handlebars templating with 20+ built-in email templates
 *
 * @example
 * // Inject EmailService in any service
 * constructor(private readonly emailService: EmailService) {}
 *
 * // Send verification email
 * await this.emailService.sendVerificationEmail(
 *   'user@telemetryflow.id',
 *   'John',
 *   'Doe',
 *   'abc123-token',
 * );
 */
@Global()
@Module({
  imports: [
    ConfigModule,
    CqrsModule,
    TypeOrmModule.forFeature([
      NotificationLogEntity,
      NotificationTemplateEntity,
      NotificationChannelEntity,
    ]),
  ],
  controllers: [NotificationController],
  providers: [
    {
      provide: EMAIL_PROVIDER,
      useClass: SMTPEmailProvider,
    },
    EmailRendererService,
    AuthEmailService,
    SecurityEmailService,
    AlertEmailService,
    UptimeEmailService,
    ReportEmailService,
    BillingEmailService,
    EmailService,
    CredentialCipher,
    ChannelConfigCipher,
    NotificationLogRepository,
    NotificationTemplateRepository,
    NotificationChannelRepository,
    ...NotificationHandlers,
  ],
  exports: [
    EmailService,
    NotificationLogRepository,
    NotificationTemplateRepository,
    NotificationChannelRepository,
  ],
})
export class NotificationModule {}
