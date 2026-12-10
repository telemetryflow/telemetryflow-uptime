import { UpdateSensorInput } from '../../domain/repositories/INetworkInfrastructureRepository';

export class UpdateSensorCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly patch: UpdateSensorInput,
  ) {}
}
