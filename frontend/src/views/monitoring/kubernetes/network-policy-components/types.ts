// Shared row shape for the Network Policy page + detail drawer.
export interface NetworkPolicyRow {
  id: string;
  name: string;
  namespace: string;
  podSelector: string;
  policyTypes: string;
  ingressRules: number;
  egressRules: number;
  status: "active" | "inactive";
}
