import { CreateSensorInput } from '../../domain/repositories/INetworkInfrastructureRepository';

export class CreateSensorCommand {
  constructor(public readonly input: CreateSensorInput) {}
}
