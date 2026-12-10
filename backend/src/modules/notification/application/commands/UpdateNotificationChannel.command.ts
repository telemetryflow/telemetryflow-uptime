export class UpdateNotificationChannelCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly config?: Record<string, unknown>,
    public readonly enabled?: boolean,
  ) {}
}
