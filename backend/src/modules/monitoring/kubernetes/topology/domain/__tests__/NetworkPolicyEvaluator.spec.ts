import {
  NetworkPolicyEvaluator,
  NetworkPolicyResource,
} from '../services/NetworkPolicyEvaluator';

const dest = { namespace: 'default', labels: { app: 'db' } };

describe('NetworkPolicyEvaluator', () => {
  it('returns unprotected when no policy selects the destination', () => {
    const evaluator = new NetworkPolicyEvaluator([]);
    expect(evaluator.evaluate({ namespace: 'default', labels: { app: 'web' } }, dest)).toBe(
      'unprotected',
    );
    expect(evaluator.isProtected(dest)).toBe(false);
  });

  it('returns blocked when a selecting policy has no matching ingress rule', () => {
    const policies: NetworkPolicyResource[] = [
      {
        namespace: 'default',
        name: 'db-lock',
        spec: {
          podSelector: { matchLabels: { app: 'db' } },
          policyTypes: ['Ingress'],
          ingress: [{ from: [{ podSelector: { matchLabels: { app: 'api' } } }] }],
        },
      },
    ];
    const evaluator = new NetworkPolicyEvaluator(policies);
    expect(evaluator.isProtected(dest)).toBe(true);
    expect(evaluator.evaluate({ namespace: 'default', labels: { app: 'web' } }, dest)).toBe(
      'blocked',
    );
  });

  it('returns allowed when an ingress rule matches the source pod selector', () => {
    const policies: NetworkPolicyResource[] = [
      {
        namespace: 'default',
        name: 'db-allow-api',
        spec: {
          podSelector: { matchLabels: { app: 'db' } },
          ingress: [{ from: [{ podSelector: { matchLabels: { app: 'api' } } }] }],
        },
      },
    ];
    const evaluator = new NetworkPolicyEvaluator(policies);
    expect(evaluator.evaluate({ namespace: 'default', labels: { app: 'api' } }, dest)).toBe(
      'allowed',
    );
  });

  it('treats an empty ingress from-list as allow-all', () => {
    const policies: NetworkPolicyResource[] = [
      {
        namespace: 'default',
        name: 'db-allow-all',
        spec: { podSelector: { matchLabels: { app: 'db' } }, ingress: [{ from: [] }] },
      },
    ];
    const evaluator = new NetworkPolicyEvaluator(policies);
    expect(evaluator.evaluate(undefined, dest)).toBe('allowed');
  });

  it('an empty podSelector selects all pods in the namespace', () => {
    const policies: NetworkPolicyResource[] = [
      {
        namespace: 'default',
        name: 'default-deny',
        spec: { podSelector: {}, policyTypes: ['Ingress'], ingress: [] },
      },
    ];
    const evaluator = new NetworkPolicyEvaluator(policies);
    expect(evaluator.isProtected(dest)).toBe(true);
    expect(evaluator.evaluate({ namespace: 'default', labels: { app: 'web' } }, dest)).toBe(
      'blocked',
    );
  });
});
