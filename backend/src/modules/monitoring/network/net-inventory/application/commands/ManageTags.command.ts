export class ManageTagsCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly tags: Array<{ key: string; value: string }>,
  ) {}
}
