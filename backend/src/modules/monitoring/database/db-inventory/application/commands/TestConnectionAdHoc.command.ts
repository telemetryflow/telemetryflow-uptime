export class TestConnectionAdHocCommand {
  constructor(
    public readonly type: string,
    public readonly connectionConfig: Record<string, unknown>,
  ) {}
}
