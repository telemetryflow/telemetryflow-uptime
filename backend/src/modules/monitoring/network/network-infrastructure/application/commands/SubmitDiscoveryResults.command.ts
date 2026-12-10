import { SubmitDiscoveryResultsInput } from '../../domain/repositories/INetworkInfrastructureRepository';

export class SubmitDiscoveryResultsCommand {
  constructor(
    public readonly organizationId: string,
    public readonly jobId: string,
    public readonly input: SubmitDiscoveryResultsInput,
  ) {}
}
