const URL_PATH_MAX = 1024;
const HOST_MAX = 256;

/**
 * Strip query string + fragment and clamp length. PII frequently rides in query
 * params (?email=…, #token=…); the backend scrubs again, but the SDK never even
 * ships it. Accepts absolute or relative URLs.
 */
export function scrubPath(url: string | undefined | null): string {
  if (!url) return '';
  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return new URL(url).pathname.slice(0, URL_PATH_MAX);
    }
  } catch {
    /* fall through to bare-path handling */
  }
  return url.split('?')[0].split('#')[0].slice(0, URL_PATH_MAX);
}

/** Split an absolute URL into { host, path }, both scrubbed + clamped. */
export function splitUrl(url: string | undefined | null): { host: string; path: string } {
  if (!url) return { host: '', path: '' };
  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const u = new URL(url);
      return { host: u.host.slice(0, HOST_MAX), path: u.pathname.slice(0, URL_PATH_MAX) };
    }
  } catch {
    /* fall through */
  }
  return { host: '', path: scrubPath(url) };
}

/** The current page path, query/fragment stripped. */
export function currentPath(): string {
  try {
    return scrubPath(location.pathname + location.search);
  } catch {
    return '';
  }
}
