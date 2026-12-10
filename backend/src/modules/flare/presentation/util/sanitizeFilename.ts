/**
 * Produce a safe filename for a Content-Disposition header. Strips path
 * separators and any character outside `[A-Za-z0-9._-]` (so CR/LF and quotes
 * cannot be injected into the response header), drops leading dots, caps length,
 * and falls back to `flare.zip` when nothing usable remains.
 */
export function sanitizeFilename(name: string | null | undefined): string {
  const fallback = "flare.zip";
  if (!name) {
    return fallback;
  }
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}
