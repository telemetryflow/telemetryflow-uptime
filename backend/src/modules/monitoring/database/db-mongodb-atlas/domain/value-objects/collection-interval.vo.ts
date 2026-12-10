import { DomainError } from "@/shared/errors";
export class CollectionInterval {
  constructor(public readonly seconds: number) {
    if (seconds < 60) throw new DomainError("Collection interval must be at least 60 seconds", "INVALID_COLLECTION_INTERVAL");
    if (seconds > 86400) throw new DomainError("Collection interval must not exceed 86400 seconds", "INVALID_COLLECTION_INTERVAL");
  }
}
