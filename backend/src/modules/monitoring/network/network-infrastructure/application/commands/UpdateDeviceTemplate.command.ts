import { UpdateDeviceTemplateInput } from '../../domain/repositories/INetworkInfrastructureRepository';

export class UpdateDeviceTemplateCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly patch: UpdateDeviceTemplateInput,
  ) {}
}
