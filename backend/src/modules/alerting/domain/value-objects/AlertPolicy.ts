/**
 * Alert response policy reference.
 *
 * Captures the human/operational context for how an alert of this kind should be
 * handled: a short name, an optional description, and an optional runbook URL.
 * This is a value object — equality is based on all fields.
 */
import { isPrivateHost } from "@/shared/ssrf-guard";
import { DomainError } from "@/shared/errors";

export interface AlertPolicyProps {
  name: string;
  description?: string;
  runbookUrl?: string;
}

const MAX_NAME_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 2000;
const URL_RE = /^https?:\/\/[^\s]+$/i;

export class AlertPolicy {
  private constructor(
    private readonly name: string,
    private readonly description: string | undefined,
    private readonly runbookUrl: string | undefined,
  ) {}

  static create(props: AlertPolicyProps): AlertPolicy {
    if (!props || typeof props.name !== "string") {
      throw new DomainError("AlertPolicy name is required", "ALERTPOLICY_NAME_IS_REQUIRED");
    }
    const name = props.name.trim();
    if (!name) {
      throw new DomainError("AlertPolicy name cannot be empty", "ALERTPOLICY_NAME_CANNOT_BE_EMPTY");
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new DomainError(
        `AlertPolicy name exceeds ${MAX_NAME_LENGTH} characters`, "ALERTPOLICY_NAME_EXCEEDS_CHARACTERS",
      );
    }

    const description = props.description?.trim() || undefined;
    if (description && description.length > MAX_DESCRIPTION_LENGTH) {
      throw new DomainError(
        `AlertPolicy description exceeds ${MAX_DESCRIPTION_LENGTH} characters`, "ALERTPOLICY_DESCRIPTION_EXCEEDS_CHARACTERS",
      );
    }

    const runbookUrl = props.runbookUrl?.trim() || undefined;
    if (runbookUrl && !URL_RE.test(runbookUrl)) {
      throw new DomainError(
        "AlertPolicy runbookUrl must be a valid http(s) URL", "ALERTPOLICY_RUNBOOKURL_INVALID",
      );
    }
    if (runbookUrl) {
      // Defense-in-depth: reject runbook URLs pointing at loopback / link-local
      // / RFC1918 hosts (the classic SSRF/metadata-exfil vector). DNS-resolved
      // blocking is additionally enforced at the outbound-fetch boundary.
      let host = "";
      try {
        host = new URL(runbookUrl).hostname;
      } catch {
        host = "";
      }
      if (isPrivateHost(host)) {
        throw new DomainError(
          "AlertPolicy runbookUrl must not point at a private/loopback/link-local host", "ALERTPOLICY_RUNBOOKURL_PRIVATE_HOST",
        );
      }
    }

    return new AlertPolicy(name, description, runbookUrl);
  }

  static fromJSON(json: AlertPolicyProps): AlertPolicy {
    return AlertPolicy.create(json);
  }

  getName(): string {
    return this.name;
  }

  getDescription(): string | undefined {
    return this.description;
  }

  getRunbookUrl(): string | undefined {
    return this.runbookUrl;
  }

  toJSON(): AlertPolicyProps {
    const json: AlertPolicyProps = { name: this.name };
    if (this.description) json.description = this.description;
    if (this.runbookUrl) json.runbookUrl = this.runbookUrl;
    return json;
  }

  equals(other: AlertPolicy): boolean {
    return (
      this.name === other.name &&
      this.description === other.description &&
      this.runbookUrl === other.runbookUrl
    );
  }
}
