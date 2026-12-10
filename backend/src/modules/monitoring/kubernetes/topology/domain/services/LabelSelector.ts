/**
 * Kubernetes label-selector matching helpers.
 *
 * Adapted from the Radar topology relationship matcher. Pure functions — no
 * framework deps, trivially unit-testable.
 */

export interface LabelSelectorRequirement {
  key: string;
  operator: 'In' | 'NotIn' | 'Exists' | 'DoesNotExist';
  values?: string[];
}

export interface LabelSelector {
  matchLabels?: Record<string, string>;
  matchExpressions?: LabelSelectorRequirement[];
}

/**
 * True if `labels` satisfies `selector`.
 *
 * Kubernetes semantics:
 *  - an empty/absent selector (`{}`) matches EVERYTHING;
 *  - a null/undefined selector matches NOTHING (caller decides — here we treat
 *    undefined as "no selector" = matches nothing to avoid over-selection);
 *  - matchLabels + matchExpressions are AND-ed together.
 */
export function selectorMatches(
  selector: LabelSelector | undefined | null,
  labels: Record<string, string> | undefined,
): boolean {
  if (selector === undefined || selector === null) return false;
  const lbls = labels ?? {};

  const hasMatchLabels =
    selector.matchLabels && Object.keys(selector.matchLabels).length > 0;
  const hasMatchExpr =
    selector.matchExpressions && selector.matchExpressions.length > 0;

  // Empty selector matches everything.
  if (!hasMatchLabels && !hasMatchExpr) return true;

  if (hasMatchLabels) {
    for (const [k, v] of Object.entries(selector.matchLabels!)) {
      if (lbls[k] !== v) return false;
    }
  }

  if (hasMatchExpr) {
    for (const req of selector.matchExpressions!) {
      if (!requirementMatches(req, lbls)) return false;
    }
  }

  return true;
}

function requirementMatches(
  req: LabelSelectorRequirement,
  labels: Record<string, string>,
): boolean {
  const present = Object.prototype.hasOwnProperty.call(labels, req.key);
  switch (req.operator) {
    case 'Exists':
      return present;
    case 'DoesNotExist':
      return !present;
    case 'In':
      return present && (req.values ?? []).includes(labels[req.key]);
    case 'NotIn':
      return !present || !(req.values ?? []).includes(labels[req.key]);
    default:
      return false;
  }
}

/**
 * Match a plain `spec.selector` map (Service-style, exact key=value AND).
 * An empty map matches nothing (a Service with no selector routes to no pods).
 */
export function plainSelectorMatches(
  selector: Record<string, string> | undefined,
  labels: Record<string, string> | undefined,
): boolean {
  if (!selector || Object.keys(selector).length === 0) return false;
  const lbls = labels ?? {};
  for (const [k, v] of Object.entries(selector)) {
    if (lbls[k] !== v) return false;
  }
  return true;
}
