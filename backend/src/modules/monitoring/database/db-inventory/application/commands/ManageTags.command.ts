export class ManageTagsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly action: "replace" | "merge" | "delete_key",
    public readonly tags?: Array<{ key: string; value: string }>,
    public readonly key?: string,
  ) {}
}
