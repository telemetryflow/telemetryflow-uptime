/**
 * NetworkPolicyEvaluator — pure domain service.
 *
 * Given the cluster's NetworkPolicies and a candidate (source -> dest) pair,
 * derives the ingress verdict, matching the Radar policy-effect model:
 *
 *  - unprotected : NO policy selects the destination workload  (K8s default-allow)
 *  - allowed     : a selecting policy has an ingress rule whose `from` peers
 *                  match the source (or an empty `from` = allow-all)
 *  - blocked     : the destination is selected by >=1 policy but no ingress
 *                  rule admits the source
 *
 * NetworkPolicies are namespaced and only affect pods in their own namespace,
 * so `podSelector` is matched against destination pods in the policy namespace.
 *
 * Pure — no framework deps, fully unit-testable.
 */
import {
  LabelSelector,
  selectorMatches,
} from './LabelSelector';

export interface NetworkPolicyPeer {
  podSelector?: LabelSelector;
  namespaceSelector?: LabelSelector;
  ipBlock?: { cidr: string; except?: string[] };
}

export interface NetworkPolicyIngressRule {
  from?: NetworkPolicyPeer[];
}

export interface NetworkPolicySpec {
  podSelector?: LabelSelector; // selects destination pods (empty = all in ns)
  policyTypes?: string[]; // ["Ingress"], ["Egress"], or both
  ingress?: NetworkPolicyIngressRule[];
}

export interface NetworkPolicyResource {
  namespace: string;
  name: string;
  spec: NetworkPolicySpec;
}

/** Minimal workload descriptor used for policy evaluation. */
export interface WorkloadDescriptor {
  namespace: string;
  labels: Record<string, string>;
}

export type PolicyVerdict = 'allowed' | 'blocked' | 'unprotected';

export class NetworkPolicyEvaluator {
  constructor(private readonly policies: NetworkPolicyResource[]) {}

  /** Policies whose podSelector selects the destination workload (Ingress-typed). */
  private selectingPolicies(dest: WorkloadDescriptor): NetworkPolicyResource[] {
    return this.policies.filter((p) => {
      if (p.namespace !== dest.namespace) return false;
      // A policy governs ingress if policyTypes is absent (defaults to Ingress
      // when ingress rules exist) or explicitly lists Ingress.
      const types = p.spec.policyTypes;
      const governsIngress =
        !types || types.length === 0 || types.includes('Ingress');
      if (!governsIngress) return false;
      // Empty podSelector selects ALL pods in the namespace.
      const sel = p.spec.podSelector;
      const selectsAll = !sel || Object.keys(sel).length === 0;
      return selectsAll || selectorMatches(sel, dest.labels);
    });
  }

  /** True when the destination is protected by at least one ingress policy. */
  isProtected(dest: WorkloadDescriptor): boolean {
    return this.selectingPolicies(dest).length > 0;
  }

  /**
   * Evaluate the ingress verdict for source -> dest.
   * `source` may be undefined (e.g. external / unknown peer) — then only
   * empty-`from` (allow-all) rules can produce `allowed`.
   */
  evaluate(
    source: WorkloadDescriptor | undefined,
    dest: WorkloadDescriptor,
  ): PolicyVerdict {
    const selecting = this.selectingPolicies(dest);
    if (selecting.length === 0) return 'unprotected';

    for (const policy of selecting) {
      const rules = policy.spec.ingress ?? [];
      for (const rule of rules) {
        // An ingress rule with no `from` admits all sources.
        if (!rule.from || rule.from.length === 0) return 'allowed';
        if (!source) continue;
        for (const peer of rule.from) {
          if (this.peerMatches(peer, source, policy.namespace)) return 'allowed';
        }
      }
    }
    return 'blocked';
  }

  private peerMatches(
    peer: NetworkPolicyPeer,
    source: WorkloadDescriptor,
    policyNamespace: string,
  ): boolean {
    // ipBlock peers never match an in-cluster workload descriptor.
    if (peer.ipBlock && !peer.podSelector && !peer.namespaceSelector) {
      return false;
    }

    // namespaceSelector present -> source namespace must be selected. Without a
    // namespaceSelector, the peer is scoped to the policy's own namespace.
    if (peer.namespaceSelector) {
      // We only have the source namespace name here; approximate namespace
      // labels with the reserved kubernetes.io/metadata.name label.
      const nsLabels = { 'kubernetes.io/metadata.name': source.namespace };
      if (!selectorMatches(peer.namespaceSelector, nsLabels)) return false;
    } else if (source.namespace !== policyNamespace) {
      return false;
    }

    // podSelector present -> source pod labels must match. Empty/absent
    // podSelector (with a namespaceSelector) admits all pods in the namespace.
    if (peer.podSelector && Object.keys(peer.podSelector).length > 0) {
      return selectorMatches(peer.podSelector, source.labels);
    }
    return true;
  }
}
