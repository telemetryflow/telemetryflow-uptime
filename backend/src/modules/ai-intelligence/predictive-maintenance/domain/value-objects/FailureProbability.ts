import { DomainError } from "@/shared/errors";
export class FailureProbability {
  constructor(readonly value: number) {
    if (value < 0 || value > 1) throw new DomainError('FailureProbability must be 0-1', "FAILUREPROBABILITY_MUST_BE_0_1");
  }
}
