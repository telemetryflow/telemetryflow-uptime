export class DeleteDeviceTemplateCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
