/** Browser environment detection + id helpers. Best-effort, no external deps. */

export interface ClientEnv {
  deviceType: string;
  browser: string;
  os: string;
}

function ua(): string {
  try {
    return navigator.userAgent || '';
  } catch {
    return '';
  }
}

function detectBrowser(s: string): string {
  if (/edg\//i.test(s)) return 'Edge';
  if (/opr\/|opera/i.test(s)) return 'Opera';
  if (/chrome|crios/i.test(s)) return 'Chrome';
  if (/firefox|fxios/i.test(s)) return 'Firefox';
  if (/safari/i.test(s)) return 'Safari';
  return '';
}

function detectOs(s: string): string {
  if (/windows/i.test(s)) return 'Windows';
  if (/android/i.test(s)) return 'Android';
  if (/iphone|ipad|ipod/i.test(s)) return 'iOS';
  if (/mac os x|macintosh/i.test(s)) return 'macOS';
  if (/linux/i.test(s)) return 'Linux';
  return '';
}

function detectDevice(s: string): string {
  if (/ipad|tablet/i.test(s)) return 'tablet';
  if (/mobi|iphone|android.+mobile/i.test(s)) return 'mobile';
  return 'desktop';
}

export function detectEnv(): ClientEnv {
  const s = ua();
  return { deviceType: detectDevice(s), browser: detectBrowser(s), os: detectOs(s) };
}

/** Cryptographically-random lowercase hex of `bytes` length. Falls back to Math.random. */
export function randomHex(bytes: number): string {
  try {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    let out = '';
    for (let i = 0; i < bytes * 2; i++) out += Math.floor(Math.random() * 16).toString(16);
    return out;
  }
}

/** Epoch-ms → OTLP nanoseconds as a decimal string. */
export function msToNano(ms: number): string {
  return String(Math.round(ms)) + '000000';
}

/** Best-effort epoch-ms for a PerformanceEntry-relative time. */
export function perfTimeToEpochMs(relativeMs: number): number {
  try {
    return performance.timeOrigin + relativeMs;
  } catch {
    return Date.now();
  }
}
