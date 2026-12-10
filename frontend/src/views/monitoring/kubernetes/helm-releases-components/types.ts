// Shared row shape for the Helm Releases page + its detail drawer.
export interface HelmReleaseRow {
  id: string;
  name: string;
  namespace: string;
  chart: string;
  version: string;
  appVersion: string;
  status: "deployed" | "failed" | "pending";
  updated: number;
  notes: string;
}
