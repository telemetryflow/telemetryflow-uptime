import { resolveConfig, type ResolvedConfig } from './config';
import { createLogger, type Logger } from './logger';
import { detectEnv, type ClientEnv } from './env';
import { SessionManager } from './session';
import { Shipper } from './shipper';
import type { ResourceContext } from './otlp';
import {
  buildErrorSpan,
  buildResourceSpan,
  buildViewSpan,
  buildVitalMetric,
} from './otlp';
import type { InstrumentContext, Teardown } from './instrument/context';
import { installPageViews } from './instrument/pageviews';
import { installVitals } from './instrument/vitals';
import { installErrors, describeError } from './instrument/errors';
import { installResources } from './instrument/resources';
import type { MaskContext, TfoRumConfig, TfoRumInstance, VitalName } from './types';

/** The running SDK. Constructed by `tfoRum()`; not exported directly. */
export class RumCore implements TfoRumInstance {
  private readonly cfg: ResolvedConfig;
  private readonly log: Logger;
  private readonly env: ClientEnv;
  private readonly session: SessionManager;
  private readonly shipper: Shipper;
  private teardowns: Teardown[] = [];
  private consent: boolean;
  private userRef: string;
  private pageHideBound = false;

  constructor(userConfig: TfoRumConfig) {
    this.cfg = resolveConfig(userConfig);
    this.log = createLogger({ debug: this.cfg.debug, silent: this.cfg.silent });
    this.env = detectEnv();
    this.consent = this.cfg.consent;
    this.userRef = this.cfg.userRef;
    this.session = new SessionManager(this.cfg.sampleRate);
    this.shipper = new Shipper(this.cfg, this.log, () => this.resourceContext());

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      this.log.warn('no DOM environment — RUM disabled');
      return;
    }
    if (this.consent) this.startCollection();
  }

  // ── lifecycle ──
  private startCollection(): void {
    this.shipper.start();
    this.bindPageHide();
    const ictx = this.instrumentContext();
    if (this.cfg.instrument.pageViews) this.teardowns.push(installPageViews(ictx));
    if (this.cfg.instrument.webVitals) this.teardowns.push(installVitals(ictx));
    if (this.cfg.instrument.errors) this.teardowns.push(installErrors(ictx));
    if (this.cfg.instrument.resources) {
      this.teardowns.push(installResources(ictx, this.cfg.instrument.traceContext));
    }
    this.log.debug('collection started', { session: this.session.sessionId() });
  }

  private bindPageHide(): void {
    if (this.pageHideBound) return;
    this.pageHideBound = true;
    const flush = (): void => this.shipper.flush(true);
    window.addEventListener('pagehide', flush, true);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.shipper.flush(true);
    });
  }

  private active(): boolean {
    return this.consent && this.session.isKept();
  }

  private resourceContext(): ResourceContext | null {
    const sessionId = this.session.sessionId();
    if (!this.consent || !sessionId) return null;
    return {
      sessionId,
      app: this.cfg.app,
      release: this.cfg.release,
      userRef: this.userRef,
      deviceType: this.env.deviceType,
      browser: this.env.browser,
      os: this.env.os,
    };
  }

  private applyMask(ctx: MaskContext): MaskContext {
    if (!this.cfg.mask) return ctx;
    try {
      return this.cfg.mask(ctx) || ctx;
    } catch (e) {
      this.log.warn('mask hook threw; using unmasked value', e);
      return ctx;
    }
  }

  private instrumentContext(): InstrumentContext {
    return {
      log: this.log,
      release: this.cfg.release,
      active: () => this.active(),
      viewId: () => this.session.currentViewId(),
      mask: (c) => this.applyMask(c),
      rotateView: () => this.session.newView(),
      emitView: (input) => {
        this.shipper.addSpan(
          buildViewSpan({ ...input, viewId: this.session.currentViewId(), release: this.cfg.release }),
        );
      },
      emitResource: (input) => {
        this.shipper.addSpan(buildResourceSpan({ ...input, viewId: this.session.currentViewId() }));
      },
      emitError: (input) => {
        this.shipper.addSpan(
          buildErrorSpan({ ...input, viewId: this.session.currentViewId(), release: this.cfg.release }),
        );
      },
      emitVital: (input: { vital: VitalName; value: number; urlPath: string; atMs: number }) => {
        this.shipper.addMetric(buildVitalMetric(input));
      },
    };
  }

  // ── public API ──
  trackView(urlPath?: string): void {
    if (!this.active()) return;
    const path = this.applyMask({ urlPath: urlPath ?? '' }).urlPath;
    this.session.newView();
    this.shipper.addSpan(
      buildViewSpan({
        urlPath: path,
        startMs: Date.now(),
        durationMs: 0,
        interactionCount: 0,
        viewId: this.session.currentViewId(),
        release: this.cfg.release,
      }),
    );
  }

  trackError(error: unknown): void {
    if (!this.active()) return;
    const d = describeError(error);
    const masked = this.applyMask({ urlPath: '', message: d.message });
    this.shipper.addSpan(
      buildErrorSpan({
        type: d.type,
        message: masked.message ?? d.message,
        stack: d.stack,
        atMs: Date.now(),
        viewId: this.session.currentViewId(),
        release: this.cfg.release,
      }),
    );
  }

  flush(): void {
    this.shipper.flush(false);
  }

  setConsent(granted: boolean): void {
    if (granted === this.consent) return;
    this.consent = granted;
    if (granted) {
      this.startCollection();
    } else {
      // Hard off: drop queue, stop shipping, forget the session.
      this.shipper.discard();
      this.shipper.stop();
      this.disposeInstruments();
      this.session.clear();
      this.log.debug('consent revoked — collection stopped, session cleared');
    }
  }

  setUser(userRef: string): void {
    this.userRef = userRef || '';
  }

  getSessionId(): string | null {
    return this.session.sessionId();
  }

  shutdown(): void {
    this.flush();
    this.shipper.stop();
    this.disposeInstruments();
  }

  private disposeInstruments(): void {
    for (const t of this.teardowns) {
      try {
        t();
      } catch {
        /* ignore */
      }
    }
    this.teardowns = [];
  }
}
