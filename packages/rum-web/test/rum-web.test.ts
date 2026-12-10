import { describe, it, expect } from 'vitest';
import { resolveConfig } from '../src/config';
import { scrubPath, splitUrl } from '../src/scrub';
import { buildViewSpan, buildVitalMetric, buildErrorSpan, wrapTraces, wrapMetrics } from '../src/otlp';
import { describeError } from '../src/instrument/errors';

describe('config', () => {
  it('throws without key/endpoint', () => {
    expect(() => resolveConfig({ endpoint: 'x' } as never)).toThrow(/key/);
    expect(() => resolveConfig({ key: 'k' } as never)).toThrow(/endpoint/);
  });

  it('derives edge urls and clamps sampleRate', () => {
    const c = resolveConfig({ key: 'k', endpoint: 'https://e.io/', sampleRate: 5 });
    expect(c.tracesUrl).toBe('https://e.io/v1/rum/traces');
    expect(c.metricsUrl).toBe('https://e.io/v1/rum/metrics');
    expect(c.sampleRate).toBe(1);
  });

  it('consent defaults on, off only when explicitly false', () => {
    expect(resolveConfig({ key: 'k', endpoint: 'e' }).consent).toBe(true);
    expect(resolveConfig({ key: 'k', endpoint: 'e', consent: false }).consent).toBe(false);
  });
});

describe('scrub', () => {
  it('strips query and fragment', () => {
    expect(scrubPath('https://a.com/p?token=secret#x')).toBe('/p');
    expect(scrubPath('/checkout?email=a@b.com')).toBe('/checkout');
  });
  it('splits host and path', () => {
    expect(splitUrl('https://api.x.com/v1/users?k=1')).toEqual({ host: 'api.x.com', path: '/v1/users' });
  });
});

describe('otlp envelopes', () => {
  const ctx = { sessionId: 's1', app: 'web', release: '1.0', userRef: '', deviceType: 'desktop', browser: 'Chrome', os: 'macOS' };

  it('wraps a view span with session.id resource attr', () => {
    const span = buildViewSpan({ urlPath: '/p', startMs: 1000, durationMs: 50, viewId: 'v1', interactionCount: 2, release: '1.0' });
    const env = wrapTraces([span], ctx) as any;
    const attrs = env.resourceSpans[0].resource.attributes;
    expect(attrs.find((a: any) => a.key === 'session.id').value.stringValue).toBe('s1');
    const sattrs = env.resourceSpans[0].scopeSpans[0].spans[0].attributes;
    expect(sattrs.find((a: any) => a.key === 'rum.event.type').value.stringValue).toBe('view');
    expect(sattrs.find((a: any) => a.key === 'url.path').value.stringValue).toBe('/p');
  });

  it('builds a vital gauge metric', () => {
    const m = buildVitalMetric({ vital: 'lcp', value: 1234, urlPath: '/p', atMs: 2000 });
    const env = wrapMetrics([m], ctx) as any;
    const metric = env.resourceMetrics[0].scopeMetrics[0].metrics[0];
    expect(metric.name).toBe('web.vital.lcp');
    expect(metric.gauge.dataPoints[0].asDouble).toBe(1234);
  });

  it('builds an error span with exception event', () => {
    const span = buildErrorSpan({ type: 'TypeError', message: 'boom', stack: 'at x', atMs: 3000, viewId: 'v', release: '1.0' });
    expect(span.events?.[0].name).toBe('exception');
    const evAttrs = span.events![0].attributes;
    expect(evAttrs.find((a) => a.key === 'exception.type')!.value.stringValue).toBe('TypeError');
  });
});

describe('describeError', () => {
  it('extracts name/message from Error', () => {
    const d = describeError(new TypeError('nope'));
    expect(d.type).toBe('TypeError');
    expect(d.message).toBe('nope');
  });
  it('handles string and unknown', () => {
    expect(describeError('str').message).toBe('str');
    expect(describeError({ a: 1 }).message).toContain('a');
  });
});
