/**
 * Node ↔ metric-series matching.
 *
 * EKS/GCE hostnames share prefixes (e.g. series "ip-10-31-7" is a prefix of
 * BOTH "ip-10-31-71-133…" and "ip-10-31-75-52…"). A naive `find(startsWith)`
 * returns the SAME series for multiple nodes — every node then shows identical
 * CPU/Memory values and identical drawer minigraphs.
 *
 * Strategy: exact match first; otherwise the LONGEST (most specific) prefix.
 */

export function findNodeSeries<T extends { name: string }>(
  series: T[],
  nodeName: string,
): T | undefined {
  if (!nodeName || !series.length) return undefined;
  const exact = series.find((s) => s.name === nodeName);
  if (exact) return exact;
  return series
    .filter((s) => nodeName.startsWith(s.name) || s.name.startsWith(nodeName))
    .sort((a, b) => b.name.length - a.name.length)[0];
}
