/**
 * Notification channel secrets: deny-by-default masking for API responses, and
 * safe restore of masked placeholders on update. Shared by the alerting and
 * notification modules.
 */
import { BadRequestException } from "@nestjs/common";

const MASK = "*****";

/** String fields that are safe to show. Everything else is hidden. */
const VISIBLE_KEYS = new Set([
  "address", "addresses", "assignmentGroup", "authType", "bcc", "botJid",
  "callerId", "cc", "channel", "chatId", "contentType", "email", "from",
  "fromEmail", "fromName", "header", "iconEmoji", "impact", "issueType",
  "mentionRoles", "method", "name", "parseMode", "priority", "projectKey",
  "recipients", "severity", "signingHeader", "smtpHost", "smtpPort",
  "smtpUser", "subject", "tableName", "title", "to", "type", "username",
]);

/** Fields that decide where the secrets get sent. */
const DESTINATION_KEYS = new Set([
  "apiUrl", "instanceUrl", "smtpHost", "url", "webhookUrl",
]);

type Config = Record<string, unknown>;

const isRecord = (v: unknown): v is Config =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function maskString(value: string, key: string, hidden: boolean): string {
  if (!value || (!hidden && VISIBLE_KEYS.has(key))) return value;
  if (!hidden && DESTINATION_KEYS.has(key)) {
    try {
      return `${new URL(value).origin}/${MASK}`;
    } catch {
      return MASK;
    }
  }
  return MASK;
}

function maskValue(value: unknown, key: string, hidden: boolean): unknown {
  if (typeof value === "string") return maskString(value, key, hidden);
  if (Array.isArray(value)) return value.map((v) => maskValue(v, key, hidden));
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        // Header names are caller-defined, so no header value is ever visible.
        maskValue(v, k, hidden || key === "headers"),
      ]),
    );
  }
  return value;
}

/** Returns a masked COPY; the input is never modified. */
export function maskChannelConfig<T extends object>(config: T): Config {
  return maskValue(config ?? {}, "", false) as Config;
}

/**
 * Replaces placeholders sent back by a client with the stored values. Throws if
 * a placeholder has no matching stored value, or if hidden values would be
 * carried over to a changed destination.
 */
export function restoreMaskedConfig(incoming: object, stored: object): Config {
  let restored = 0;
  let destinationChanged = false;

  const walk = (
    next: unknown,
    prev: unknown,
    key: string,
    hidden: boolean,
  ): unknown => {
    if (typeof next === "string") {
      let result = next;
      if (next.includes(MASK)) {
        if (typeof prev !== "string" || maskString(prev, key, hidden) !== next) {
          throw new BadRequestException(
            `Re-enter the value of "${key}": a masked placeholder cannot be saved`,
          );
        }
        restored += 1;
        result = prev;
      }
      if (DESTINATION_KEYS.has(key) && result !== prev) destinationChanged = true;
      return result;
    }
    if (Array.isArray(next)) {
      const before = Array.isArray(prev) ? prev : [];
      return next.map((v, i) => walk(v, before[i], key, hidden));
    }
    if (isRecord(next)) {
      const before = isRecord(prev) ? prev : {};
      return Object.fromEntries(
        Object.entries(next).map(([k, v]) => [
          k,
          walk(v, before[k], k, hidden || key === "headers"),
        ]),
      );
    }
    return next;
  };

  const result = walk(incoming, stored, "", false) as Config;
  if (restored > 0 && destinationChanged) {
    throw new BadRequestException(
      "Re-enter the channel secrets when changing the destination",
    );
  }
  return result;
}
