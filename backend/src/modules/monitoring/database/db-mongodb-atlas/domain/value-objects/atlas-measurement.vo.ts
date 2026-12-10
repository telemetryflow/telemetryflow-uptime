import { DomainError } from "@/shared/errors";
export class AtlasMeasurement {
  constructor(
    public readonly name: string,
    public readonly value: number,
    public readonly units: string,
    public readonly timestamp: Date,
  ) {
    if (!name) throw new DomainError("Measurement name is required", "ATLAS_MEASUREMENT_NAME_REQUIRED");
    if (value === undefined || value === null) throw new DomainError("Measurement value is required", "ATLAS_MEASUREMENT_VALUE_REQUIRED");
    if (!timestamp) throw new DomainError("Measurement timestamp is required", "ATLAS_MEASUREMENT_TIMESTAMP_REQUIRED");
  }
}
