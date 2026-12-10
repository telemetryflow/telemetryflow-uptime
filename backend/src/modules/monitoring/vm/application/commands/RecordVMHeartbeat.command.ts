export class RecordVMHeartbeatCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
