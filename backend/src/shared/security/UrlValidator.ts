import { BadRequestException } from "@nestjs/common";
import * as dns from "dns/promises";
import { isPrivateHost } from "../ssrf-guard";

const BLOCKED_HOSTNAMES = [
  "localhost",
  "ip6-localhost",
  "ip6-loopback",
];

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".local",
  ".internal",
  ".svc",
  ".cluster.local",
  ".localhost",
];

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.includes(lower)) return true;
  return BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => lower.endsWith(suffix) || lower === suffix.slice(1));
}

/** Every A and AAAA record: one internal answer is enough to refuse. */
async function resolveHostname(hostname: string): Promise<string[]> {
  const answers = await Promise.allSettled([
    dns.resolve4(hostname),
    dns.resolve6(hostname),
  ]);
  return answers.flatMap((a) => (a.status === "fulfilled" ? a.value : []));
}

export class UrlValidator {
  static async validatePublicUrl(url: string): Promise<void> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException(`URL is not allowed: invalid URL format`);
    }

    if (parsed.protocol !== "https:") {
      throw new BadRequestException(`URL is not allowed: only HTTPS protocol is allowed`);
    }

    await this.validateHostname(parsed.hostname);
  }

  static async validateMonitorUrl(url: string): Promise<void> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException(`URL is not allowed: invalid URL format`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new BadRequestException(`URL is not allowed: only HTTP/HTTPS protocols are allowed`);
    }

    await this.validateHostname(parsed.hostname);
  }

  static async validateWebhookUrl(url: string): Promise<void> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException(`URL is not allowed: invalid URL format`);
    }

    if (parsed.protocol !== "https:") {
      throw new BadRequestException(`URL is not allowed: webhook URLs must use HTTPS`);
    }

    await this.validateHostname(parsed.hostname);
  }

  private static async validateHostname(hostname: string): Promise<void> {
    if (isBlockedHostname(hostname) || isPrivateHost(hostname)) {
      throw new BadRequestException(`URL is not allowed: hostname "${hostname}" is blocked`);
    }

    const resolved = await resolveHostname(hostname);
    if (resolved.length === 0) {
      throw new BadRequestException(`URL is not allowed: cannot resolve hostname "${hostname}"`);
    }

    if (resolved.some((ip) => isPrivateHost(ip))) {
      throw new BadRequestException(`URL is not allowed: resolved to internal/private IP address`);
    }
  }
}
