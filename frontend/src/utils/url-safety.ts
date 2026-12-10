/**
 * URL safety helpers — guard against open-redirect and javascript:-scheme
 * injection when a value comes from a query param, server/telemetry payload,
 * or any other untrusted source.
 */

/**
 * Normalize an untrusted value to a safe, same-origin RELATIVE path.
 *
 * Only accepts a path that starts with a single `/` (not `//`, not `/\`, and
 * not an absolute URL with a scheme). Protocol-relative (`//evil.com`) and
 * backslash variants are rejected because browsers treat them as off-origin.
 * Anything else falls back to `fallback`.
 */
export function safeRelativePath(value: unknown, fallback = "/home"): string {
  if (typeof value !== "string" || value.length === 0) return fallback;
  // Must be an absolute-path reference: single leading slash, no scheme,
  // no protocol-relative `//` or backslash trick.
  if (value[0] !== "/") return fallback;
  if (value[1] === "/" || value[1] === "\\") return fallback;
  // Reject control characters that could be used to smuggle a scheme.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

/**
 * Return `url` only when it is an http(s) URL; otherwise `undefined`.
 *
 * Use for any `:href` / `:src` bound to a server-, user-, or telemetry-derived
 * URL so `javascript:`, `data:`, `vbscript:`, etc. schemes cannot execute.
 * Relative URLs (resolved against the current origin) are preserved.
 */
export function safeHref(url: unknown): string | undefined {
  if (typeof url !== "string" || url.length === 0) return undefined;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return url;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Return `url` only when it is safe to use as an `<img>` src: an http(s) URL, a
 * same-origin relative path, or a base64 `data:image/(png|jpeg|gif|webp)` URI
 * (e.g. a server-rendered MFA QR code or an avatar).
 *
 * Rejects `javascript:`, `data:text/html`, and `data:image/svg+xml` (SVG can
 * carry script), so an attacker-influenced value cannot smuggle an active
 * payload into the page. Returns `undefined` for anything else.
 */
export function safeImageSrc(url: unknown): string | undefined {
  if (typeof url !== "string" || url.length === 0) return undefined;
  if (/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]+$/.test(url)) {
    return url;
  }
  return safeHref(url);
}
