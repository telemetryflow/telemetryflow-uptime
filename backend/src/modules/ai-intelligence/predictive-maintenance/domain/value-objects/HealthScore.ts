import { DomainError } from "@/shared/errors";
export class HealthScore {
  constructor(readonly value: number) {
    if (value < 0 || value > 100) throw new DomainError('HealthScore must be 0-100', "HEALTHSCORE_MUST_BE_0_100");
  }
}
