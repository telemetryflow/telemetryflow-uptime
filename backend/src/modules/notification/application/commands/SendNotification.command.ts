export type NotificationChannelType =
  | 'email'
  | 'slack'
  | 'webhook'
  | 'pagerduty'
  | 'teams';

export class SendNotificationCommand {
  constructor(
    public readonly organizationId: string,
    public readonly channelId: string,
    public readonly channelType: NotificationChannelType,
    public readonly subject: string,
    public readonly body: string,
    public readonly templateName?: string,
    public readonly templateData?: Record<string, unknown>,
    public readonly metadata?: Record<string, unknown>,
    /** Alert fingerprint — enables idempotent dedupe of repeat sends. */
    public readonly fingerprint?: string,
  ) {}
}
