export class TsdbCompressionBacklogAlertEvent {
  constructor(
    public readonly instanceId: string,
    public readonly hypertableName: string,
    public readonly uncompressedChunks: number,
    public readonly organizationId: string,
  ) {}
}
