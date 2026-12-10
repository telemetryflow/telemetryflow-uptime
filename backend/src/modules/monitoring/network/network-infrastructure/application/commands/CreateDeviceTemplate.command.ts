import { CreateDeviceTemplateInput } from '../../domain/repositories/INetworkInfrastructureRepository';

export class CreateDeviceTemplateCommand {
  constructor(public readonly input: CreateDeviceTemplateInput) {}
}
