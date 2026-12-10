import { randomHex } from './env';

const STORAGE_KEY = 'tfo_rum_session';
const IDLE_MS = 30 * 60 * 1000; // 30 min idle window
const MAX_MS = 24 * 60 * 60 * 1000; // 24 h hard cap

interface StoredSession {
  id: string;
  started: number;
  last: number;
  /** Head-sampling verdict, decided once per session. */
  kept: boolean;
}

/** Wrap sessionStorage defensively (private mode / disabled storage throws). */
function readStore(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed || typeof parsed.id !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStore(s: StoredSession): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable — session lives in-memory for the page lifetime */
  }
}

function clearStore(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Session model: 30-min idle rollover, 24-h hard cap, deterministic per-session
 * head-sampling. `kept === false` means the SDK collects nothing for this session.
 */
export class SessionManager {
  private current: StoredSession | null = null;
  private viewId: string = randomHex(12);

  constructor(private readonly sampleRate: number) {}

  /** Resolve (creating/rolling as needed) the active session. */
  private resolve(): StoredSession {
    const now = Date.now();
    const existing = this.current ?? readStore();
    if (
      existing &&
      now - existing.last < IDLE_MS &&
      now - existing.started < MAX_MS
    ) {
      existing.last = now;
      this.current = existing;
      writeStore(existing);
      return existing;
    }
    // New session.
    const fresh: StoredSession = {
      id: randomHex(16),
      started: now,
      last: now,
      kept: this.decideSampling(),
    };
    this.current = fresh;
    this.viewId = randomHex(12);
    writeStore(fresh);
    return fresh;
  }

  private decideSampling(): boolean {
    if (this.sampleRate >= 1) return true;
    if (this.sampleRate <= 0) return false;
    return Math.random() < this.sampleRate;
  }

  /** The session id if the session is sampled-in, else null. */
  sessionId(): string | null {
    const s = this.resolve();
    return s.kept ? s.id : null;
  }

  /** True when the current session should collect + ship. */
  isKept(): boolean {
    return this.resolve().kept;
  }

  /** Current view id (rotated on route change via `newView`). */
  currentViewId(): string {
    return this.viewId;
  }

  /** Rotate the view id (call on route change) and return the new id. */
  newView(): string {
    this.viewId = randomHex(12);
    return this.viewId;
  }

  /** Forget the session entirely (consent withdrawal). */
  clear(): void {
    this.current = null;
    clearStore();
  }
}
