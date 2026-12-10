import { DomainError } from "@/shared/errors";
export class PredictionModelId {
  constructor(readonly value: string) {
    if (!value) throw new DomainError('PredictionModelId cannot be empty', "PREDICTIONMODELID_CANNOT_BE_EMPTY");
  }

  equals(other: PredictionModelId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
