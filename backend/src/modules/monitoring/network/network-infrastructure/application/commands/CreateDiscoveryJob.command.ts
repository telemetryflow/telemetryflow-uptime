import { CreateDiscoveryJobInput } from '../../domain/repositories/INetworkInfrastructureRepository';

export class CreateDiscoveryJobCommand {
  constructor(public readonly input: CreateDiscoveryJobInput) {}
}
