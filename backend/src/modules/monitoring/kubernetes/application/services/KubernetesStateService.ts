import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

import { KubernetesHelmReleaseEntity } from "../../infrastructure/persistence/entities/KubernetesHelmRelease.entity";
import { KubernetesNetworkPolicyEntity } from "../../infrastructure/persistence/entities/KubernetesNetworkPolicy.entity";
import { bytesToMi } from "@/shared/utils/units";

export interface HelmReleaseDto {
  id: string;
  name: string;
  namespace: string;
  chart: string;
  version: string;
  appVersion: string;
  status: string;
  revision: number;
  updated: number; // epoch ms
  notes: string;
}

export interface NetworkPolicyDto {
  id: string;
  name: string;
  namespace: string;
  podSelector: string;
  policyTypes: string;
  ingressRules: number;
  egressRules: number;
  status: "active" | "inactive";
  spec?: Record<string, unknown> | null;
}

export interface ResourceTopologyRow {
  id: string;
  name: string;
  namespace: string;
  kind: string;
  cpuRequests: number; // millicores
  cpuLimits: number; // millicores
  memRequests: number; // Mi
  memLimits: number; // Mi
  podCount: number;
  utilization: number; // % (requests/limits)
  status: "healthy" | "degraded" | "unhealthy";
}

/** Read-only queries for the Helm / NetworkPolicy / Resource-Topology pages. */
@Injectable()
export class KubernetesStateService {
  constructor(
    @InjectRepository(KubernetesHelmReleaseEntity)
    private readonly helmRepo: Repository<KubernetesHelmReleaseEntity>,
    @InjectRepository(KubernetesNetworkPolicyEntity)
    private readonly netpolRepo: Repository<KubernetesNetworkPolicyEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async listHelmReleases(
    organizationId: string,
    clusterId: string,
  ): Promise<HelmReleaseDto[]> {
    const rows = await this.helmRepo.find({
      where: { organizationId, clusterId },
      order: { namespace: "ASC", name: "ASC" },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      namespace: r.namespace,
      chart: r.chart,
      version: r.version,
      appVersion: r.appVersion,
      status: r.status,
      revision: r.revision,
      updated: (r.updatedAtHelm ?? r.updatedAt)?.getTime?.() ?? Date.now(),
      notes: r.notes,
    }));
  }

  async listNetworkPolicies(
    organizationId: string,
    clusterId: string,
  ): Promise<NetworkPolicyDto[]> {
    const rows = await this.netpolRepo.find({
      where: { organizationId, clusterId },
      order: { namespace: "ASC", name: "ASC" },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      namespace: r.namespace,
      podSelector: r.podSelector,
      policyTypes: r.policyTypes,
      ingressRules: r.ingressRules,
      egressRules: r.egressRules,
      status: (r.status as "active" | "inactive") ?? "active",
      spec: r.spec,
    }));
  }

  /**
   * Per-deployment resource footprint (CPU/mem requests+limits). Built from the
   * REAL ingested pod containers (kubernetes_pods.containers carries
   * cpuRequest/cpuLimit in millicores and memoryRequest/memoryLimit in bytes —
   * the agent's per-pod values), summed across the pods owned by each
   * deployment. Deployment container specs do NOT carry requests/limits, so
   * reading them there yields all-zeros; the pod tier is the source of truth.
   * Powers the Resource Topology table + treemap.
   */
  async getResourceTopology(
    organizationId: string,
    clusterId: string,
  ): Promise<ResourceTopologyRow[]> {
    const [deployments, pods] = await Promise.all([
      this.dataSource.query(
        `SELECT d.id, d.name, d.replicas, d.ready_replicas,
                COALESCE(ns.name, '') AS namespace
           FROM kubernetes_deployments d
           LEFT JOIN kubernetes_namespaces ns ON ns.id = d.namespace_id
          WHERE d.organization_id = $1 AND d.cluster_id = $2`,
        [organizationId, clusterId],
      ),
      // kubernetes_pods is cluster-scoped (no organization_id column); the
      // cluster already belongs to the org, so filtering by cluster_id is correct.
      this.dataSource.query(
        `SELECT p.name, p.containers,
                COALESCE(ns.name, '') AS namespace
           FROM kubernetes_pods p
           LEFT JOIN kubernetes_namespaces ns ON ns.id = p.namespace_id
          WHERE p.cluster_id = $1`,
        [clusterId],
      ),
    ]);

    // Index deployments per namespace, longest-name first, so a pod matches its
    // most-specific owning Deployment by name prefix. Pod ownerReferences are
    // often empty in the synced data, so name matching (pod "<deploy>-<rs>-<id>")
    // is the reliable link — not the owner columns.
    const depsByNs = new Map<string, string[]>();
    for (const d of deployments as any[]) {
      const arr = depsByNs.get(d.namespace) ?? [];
      arr.push(d.name);
      depsByNs.set(d.namespace, arr);
    }
    for (const arr of depsByNs.values()) arr.sort((a, b) => b.length - a.length);

    // Aggregate pod-container resources per owning Deployment (keyed "ns/name").
    type Agg = { cpuReq: number; cpuLim: number; memReq: number; memLim: number; pods: number };
    const byWorkload = new Map<string, Agg>();
    for (const p of pods as any[]) {
      const candidates = depsByNs.get(p.namespace) ?? [];
      const dep = candidates.find(
        (name) => p.name === name || (p.name as string).startsWith(`${name}-`),
      );
      if (!dep) continue;
      const key = `${p.namespace}/${dep}`;
      const agg = byWorkload.get(key) ?? { cpuReq: 0, cpuLim: 0, memReq: 0, memLim: 0, pods: 0 };
      const raw = p.containers;
      const containers: any[] = Array.isArray(raw)
        ? raw
        : typeof raw === "string"
          ? safeJsonArray(raw)
          : [];
      for (const c of containers) {
        agg.cpuReq += Number(c?.cpuRequest) || 0; // millicores
        agg.cpuLim += Number(c?.cpuLimit) || 0; // millicores
        agg.memReq += bytesToMi(c?.memoryRequest); // bytes → Mi
        agg.memLim += bytesToMi(c?.memoryLimit); // bytes → Mi
      }
      agg.pods += 1;
      byWorkload.set(key, agg);
    }

    return (deployments as any[]).map((d): ResourceTopologyRow => {
      const agg = byWorkload.get(`${d.namespace}/${d.name}`);
      const cpuReq = agg?.cpuReq ?? 0;
      const cpuLim = agg?.cpuLim ?? 0;
      const memReq = agg?.memReq ?? 0;
      const memLim = agg?.memLim ?? 0;
      const replicas = Number(d.replicas ?? 0);
      const ready = Number(d.ready_replicas ?? 0);
      const utilization = cpuLim > 0 ? Math.round((cpuReq / cpuLim) * 100) : 0;
      const status: ResourceTopologyRow["status"] =
        replicas === 0 || ready === 0
          ? "unhealthy"
          : ready < replicas
            ? "degraded"
            : "healthy";
      return {
        id: d.id,
        name: d.name,
        namespace: d.namespace,
        kind: "Deployment",
        cpuRequests: Math.round(cpuReq),
        cpuLimits: Math.round(cpuLim),
        memRequests: Math.round(memReq),
        memLimits: Math.round(memLim),
        podCount: agg?.pods ?? replicas,
        utilization,
        status,
      };
    });
  }
}

/** Parse a JSON array string defensively; returns [] on any failure. */
function safeJsonArray(s: string): any[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

