import { DomainError } from "@/shared/errors";
/**
 * A structured, categorized alert tag.
 *
 * Tags enrich alerts with searchable, comprehensive metadata such as the
 * originating provider (e.g. prometheus, aws, kubernetes), the environment
 * (production, staging), the affected service, severity/priority badges, or any
 * free-form key/value pair. Tags are distinct from Prometheus-style `labels`:
 * labels are flat string maps emitted by data sources, while tags are explicitly
 * structured and categorized for display and filtering.
 */
export enum AlertTagCategory {
  PROVIDER = "provider",
  ENVIRONMENT = "environment",
  SERVICE = "service",
  SEVERITY = "severity",
  PRIORITY = "priority",
  CUSTOM = "custom",
}

export interface AlertTagProps {
  key: string;
  value: string;
  category?: AlertTagCategory;
}

const MAX_KEY_LENGTH = 100;
const MAX_VALUE_LENGTH = 500;

export class AlertTag {
  private constructor(
    private readonly key: string,
    private readonly value: string,
    private readonly category: AlertTagCategory,
  ) {}

  static create(props: AlertTagProps): AlertTag {
    if (!props || typeof props.key !== "string") {
      throw new DomainError("AlertTag key is required", "ALERTTAG_KEY_IS_REQUIRED");
    }
    const key = props.key.trim().toLowerCase();
    if (!key) {
      throw new DomainError("AlertTag key cannot be empty", "ALERTTAG_KEY_CANNOT_BE_EMPTY");
    }
    if (key.length > MAX_KEY_LENGTH) {
      throw new DomainError(`AlertTag key exceeds ${MAX_KEY_LENGTH} characters`, "ALERTTAG_KEY_EXCEEDS_CHARACTERS");
    }

    if (typeof props.value !== "string") {
      throw new DomainError("AlertTag value is required", "ALERTTAG_VALUE_IS_REQUIRED");
    }
    const value = props.value.trim();
    if (!value) {
      throw new DomainError("AlertTag value cannot be empty", "ALERTTAG_VALUE_CANNOT_BE_EMPTY");
    }
    if (value.length > MAX_VALUE_LENGTH) {
      throw new DomainError(`AlertTag value exceeds ${MAX_VALUE_LENGTH} characters`, "ALERTTAG_VALUE_EXCEEDS_CHARACTERS");
    }

    const category =
      props.category && isValidCategory(props.category)
        ? props.category
        : AlertTagCategory.CUSTOM;

    return new AlertTag(key, value, category);
  }

  static fromJSON(json: AlertTagProps): AlertTag {
    return AlertTag.create(json);
  }

  /**
   * Build a CUSTOM-category tag from a single Prometheus-style label pair.
   */
  static fromLabel(key: string, value: string): AlertTag {
    return AlertTag.create({ key, value, category: AlertTagCategory.CUSTOM });
  }

  /**
   * Convert a flat labels map into an array of CUSTOM tags.
   */
  static fromLabels(labels: Record<string, string>): AlertTag[] {
    if (!labels) return [];
    return Object.entries(labels).map(([k, v]) =>
      AlertTag.fromLabel(k, String(v)),
    );
  }

  /**
   * Collapse an array of tags into a flat labels map. Duplicate keys keep the
   * last value encountered.
   */
  static toLabels(tags: AlertTag[]): Record<string, string> {
    const out: Record<string, string> = {};
    for (const tag of tags) {
      out[tag.key] = tag.value;
    }
    return out;
  }

  getKey(): string {
    return this.key;
  }

  getValue(): string {
    return this.value;
  }

  getCategory(): AlertTagCategory {
    return this.category;
  }

  toJSON(): Required<AlertTagProps> {
    return { key: this.key, value: this.value, category: this.category };
  }

  equals(other: AlertTag): boolean {
    return (
      this.key === other.key &&
      this.value === other.value &&
      this.category === other.category
    );
  }
}

function isValidCategory(value: string): boolean {
  return Object.values(AlertTagCategory).includes(value as AlertTagCategory);
}
