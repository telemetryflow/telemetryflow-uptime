/**
 * Sentry envelope parser (spec §14.3). Envelopes are newline-delimited:
 *   <envelope-header-json>\n
 *   <item-header-json>\n <payload>\n   (repeated)
 * An item header MAY carry a byte `length`; when present the payload is exactly
 * that many bytes, otherwise it runs to the next newline. Pure; byte-accurate via
 * Buffer offsets. Implemented from the public protocol (no Sentry code).
 */
export interface EnvelopeItem {
  type: string;
  headers: Record<string, unknown>;
  /** Parsed JSON when the payload is JSON, else the raw string. */
  payload: unknown;
}

export interface ParsedEnvelope {
  header: Record<string, unknown>;
  items: EnvelopeItem[];
}

function readLine(buf: Buffer, start: number): { line: string; next: number } | null {
  if (start >= buf.length) return null;
  const nl = buf.indexOf(0x0a, start);
  if (nl === -1) return { line: buf.toString("utf8", start, buf.length), next: buf.length };
  return { line: buf.toString("utf8", start, nl), next: nl + 1 };
}

function tryJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}

export function parseEnvelope(input: string | Buffer): ParsedEnvelope | null {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");

  const headerLine = readLine(buf, 0);
  if (!headerLine) return null;
  let header: Record<string, unknown>;
  try {
    header = JSON.parse(headerLine.line) as Record<string, unknown>;
  } catch {
    return null;
  }

  let pos = headerLine.next;
  const items: EnvelopeItem[] = [];

  while (pos < buf.length) {
    const hdrLine = readLine(buf, pos);
    if (!hdrLine) break;
    pos = hdrLine.next;
    if (hdrLine.line.trim() === "") continue; // tolerate blank separators

    let itemHeader: Record<string, unknown>;
    try {
      itemHeader = JSON.parse(hdrLine.line) as Record<string, unknown>;
    } catch {
      break; // malformed item header — stop parsing further items
    }

    let payloadStr: string;
    const len = itemHeader.length;
    if (typeof len === "number" && len >= 0) {
      const end = Math.min(pos + len, buf.length);
      payloadStr = buf.toString("utf8", pos, end);
      pos = end;
      if (buf[pos] === 0x0a) pos += 1; // consume the trailing newline
    } else {
      const payloadLine = readLine(buf, pos);
      if (!payloadLine) {
        payloadStr = "";
        pos = buf.length;
      } else {
        payloadStr = payloadLine.line;
        pos = payloadLine.next;
      }
    }

    items.push({
      type: String(itemHeader.type ?? ""),
      headers: itemHeader,
      payload: tryJson(payloadStr),
    });
  }

  return { header, items };
}
