import { Injectable, Logger, Inject } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { Cron } from "@nestjs/schedule";
import {
  IServiceRepository,
  SERVICE_REPOSITORY,
} from "../../domain/repositories/IServiceRepository";
import {
  IServiceDependencyRepository,
  SERVICE_DEPENDENCY_REPOSITORY,
} from "../../domain/repositories/IServiceDependencyRepository";
import { ServiceEntity } from "../../infrastructure/persistence/entities/Service.entity";
import { ServiceDependencyEntity } from "../../infrastructure/persistence/entities/ServiceDependency.entity";

/**
 * SyncK8sServicesHandler auto-discovers Kubernetes Services and registers
 * them in the Service Map. Runs on a 2-minute cron schedule.
 *
 * This bridges the gap between Network Map (L3/L4 topology) and Service Map
 * (L7 application-level dependencies) by:
 * 1. Reading KubernetesService entities from PostgreSQL
 * 2. Upserting corresponding ServiceMap.Service entries
 * 3. Creating service dependencies from Ingress→Service→Pod relationships
 */
@Injectable()
export class SyncK8sServicesHandler {
  private readonly logger = new Logger(SyncK8sServicesHandler.name);

  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepo: IServiceRepository,
    @Inject(SERVICE_DEPENDENCY_REPOSITORY)
    private readonly dependencyRepo: IServiceDependencyRepository,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  @Cron("*/2 * * * *") // Every 2 minutes
  async syncKubernetesServices(): Promise<void> {
    try {
      await this.execute();
    } catch (err) {
      this.logger.warn(`K8S→ServiceMap sync failed: ${err}`);
    }
  }

  async execute(): Promise<void> {
    // 1. Get all K8S services across all organizations
    const k8sServices: any[] = await this.dataSource.query(`
      SELECT
        ks.id, ks.name, ks.namespace, ks.type, ks.cluster_ip,
        ks.external_ips, ks.ports, ks.selector, ks.endpoint_count,
        ks.labels, ks.organization_id, ks.cluster_id,
        kc.name AS cluster_name
      FROM kubernetes_services ks
      INNER JOIN kubernetes_clusters kc ON kc.id = ks.cluster_id
      WHERE kc.deleted_at IS NULL
    `);

    if (k8sServices.length === 0) return;

    // Group by organization
    const byOrg = new Map<string, typeof k8sServices>();
    for (const svc of k8sServices) {
      const orgId = svc.organization_id;
      if (!byOrg.has(orgId)) byOrg.set(orgId, []);
      byOrg.get(orgId)!.push(svc);
    }

    let upserted = 0;
    let depsCreated = 0;

    for (const [organizationId, services] of byOrg) {
      // 2. Get existing ServiceMap services for this org
      const existing = await this.serviceRepo.findAll(organizationId);
      const existingByName = new Map<string, ServiceEntity>();
      for (const e of existing) {
        existingByName.set(e.name, e);
      }

      // 3. Upsert K8S services as ServiceMap entries
      for (const svc of services) {
        const svcMapName = `${svc.name}.${svc.namespace}`;
        const serviceType = this.inferServiceType(svc);
        const endpoint = this.buildEndpoint(svc);
        const status = svc.endpoint_count > 0 ? "healthy" : "degraded";

        const ex = existingByName.get(svcMapName);
        if (ex) {
          // Update existing service
          await this.serviceRepo.update(ex.id, {
            status: status as any,
            endpoint,
            metadata: {
              ...((ex.metadata as any) || {}),
              kubernetesId: svc.id,
              kubernetesType: svc.type,
              clusterIP: svc.cluster_ip,
              externalIPs: svc.external_ips,
              ports: svc.ports,
              endpointCount: svc.endpoint_count,
              clusterName: svc.cluster_name,
              lastK8sSync: new Date().toISOString(),
            },
          });
        } else {
          // Create new service. Guarded against the (org, lower(name)) unique
          // index — a concurrent sync run may have created it between our
          // findAll snapshot and now; ignore that race instead of duplicating.
          const created = await this.safeCreateService({
            name: svcMapName,
            type: serviceType as any,
            status: status as any,
            namespace: svc.namespace,
            endpoint,
            environment: svc.cluster_name || "kubernetes",
            tags: ["kubernetes", "auto-discovered", `cluster:${svc.cluster_name}`],
            metadata: {
              kubernetesId: svc.id,
              kubernetesType: svc.type,
              clusterIP: svc.cluster_ip,
              externalIPs: svc.external_ips,
              ports: svc.ports,
              selector: svc.selector,
              endpointCount: svc.endpoint_count,
              clusterName: svc.cluster_name,
              lastK8sSync: new Date().toISOString(),
            },
            organizationId,
          });
          if (created) upserted++;
        }
      }

      // 4. Create dependencies from Ingress→Service relationships
      const ingresses: any[] = await this.dataSource.query(`
        SELECT ki.id, ki.name, ki.namespace, ki.rules, ki.cluster_id, ki.organization_id
        FROM kubernetes_ingresses ki
        INNER JOIN kubernetes_clusters kc ON kc.id = ki.cluster_id
        WHERE ki.organization_id = $1 AND kc.deleted_at IS NULL
      `, [organizationId]);

      // Refresh existing map after upserts
      const refreshed = await this.serviceRepo.findAll(organizationId);
      const refreshedByName = new Map<string, ServiceEntity>();
      for (const e of refreshed) refreshedByName.set(e.name, e);

      const existingDeps = await this.dependencyRepo.findAll(organizationId);
      const depKeys = new Set(existingDeps.map(
        (d: ServiceDependencyEntity) => `${d.sourceServiceId}→${d.targetServiceId}`,
      ));

      for (const ing of ingresses) {
        // Model the Ingress as its OWN distinct gateway node (NOT the backend
        // service). Previously we looked up a "service" named `${ing.name}.${ns}`,
        // but an Ingress named e.g. "tfo-viz" resolves to the SAME entity as its
        // backend Service "tfo-viz.<ns>", producing a self-loop edge (source ===
        // target) that renders as a dot with no connecting line. A dedicated
        // `.ingress` gateway node makes the Ingress→Service edge real.
        const gatewayName = `${ing.name}.${ing.namespace}.ingress`;
        let gatewaySvc = refreshedByName.get(gatewayName);
        if (!gatewaySvc) {
          const created = await this.safeCreateService({
            // `service_type` enum has no 'gateway' value — an Ingress is an API
            // entry point, so use 'api'. The `.ingress` name + metadata.source
            // mark it as an ingress gateway node.
            name: gatewayName,
            type: "api" as any,
            status: "healthy" as any,
            namespace: ing.namespace,
            endpoint: `ingress://${ing.name}.${ing.namespace}`,
            environment: "kubernetes",
            tags: ["kubernetes", "ingress", "auto-discovered"],
            metadata: {
              source: "kubernetes-ingress",
              ingressId: ing.id,
              ingressName: ing.name,
              clusterId: ing.cluster_id,
              lastK8sSync: new Date().toISOString(),
            },
            organizationId,
          });
          // On a create-race the unique index rejects the second insert; fall
          // back to a refresh-by-name so the edge below always has a real id.
          gatewaySvc =
            created ??
            (await this.serviceRepo.findAll(organizationId)).find(
              (e) => e.name === gatewayName,
            );
          if (gatewaySvc) refreshedByName.set(gatewayName, gatewaySvc);
          if (created) upserted++;
        }

        const rules = ing.rules || [];
        for (const rule of rules) {
          const paths = rule.paths || [];
          for (const path of paths) {
            const backendName = path.service_name || path.serviceName;
            if (!backendName) continue;

            const targetSvcName = `${backendName}.${ing.namespace}`;
            const targetSvc = refreshedByName.get(targetSvcName);

            // Skip if either endpoint is missing, or the edge would be a
            // self-loop (defensive — a gateway node is never its own backend).
            if (
              gatewaySvc &&
              targetSvc &&
              gatewaySvc.id !== targetSvc.id
            ) {
              const depKey = `${gatewaySvc.id}→${targetSvc.id}`;
              if (!depKeys.has(depKey)) {
                await this.dependencyRepo.create({
                  sourceServiceId: gatewaySvc.id,
                  targetServiceId: targetSvc.id,
                  type: "sync" as any,
                  status: "active" as any,
                  protocol: "http",
                  metadata: {
                    source: "kubernetes-ingress",
                    host: rule.host || "*",
                    path: path.path || "/",
                  },
                  organizationId,
                });
                depKeys.add(depKey);
                depsCreated++;
              }
            }
          }
        }
      }
    }

    if (upserted > 0 || depsCreated > 0) {
      this.logger.log(
        `K8S→ServiceMap sync: ${upserted} services created, ${depsCreated} dependencies created`,
      );
    }
  }

  /**
   * Create a service row, tolerating the (organization_id, lower(name)) unique
   * index: on a create-race a concurrent run may insert the same service first,
   * so a duplicate-key error (PG 23505) is EXPECTED and swallowed (returns
   * undefined) instead of duplicating the row or crashing the sync.
   */
  private async safeCreateService(
    entity: Partial<ServiceEntity>,
  ): Promise<ServiceEntity | undefined> {
    try {
      return await this.serviceRepo.create(entity);
    } catch (err) {
      const code = (err as { code?: string; driverError?: { code?: string } })
        ?.code ?? (err as { driverError?: { code?: string } })?.driverError?.code;
      if (code === "23505") {
        // Unique violation — the row already exists (create-race). Not an error.
        return undefined;
      }
      throw err;
    }
  }

  /**
   * Infer ServiceMap type from K8S service type.
   */
  private inferServiceType(svc: any): string {
    const name = (svc.name || "").toLowerCase();
    const svcType = (svc.type || "").toLowerCase();

    // Name-based inference
    if (name.includes("redis") || name.includes("cache") || name.includes("memcached")) return "cache";
    if (name.includes("postgres") || name.includes("mysql") || name.includes("mongo") || name.includes("clickhouse")) return "database";
    if (name.includes("rabbitmq") || name.includes("kafka") || name.includes("nats") || name.includes("queue")) return "queue";
    if (name.includes("frontend") || name.includes("viz") || name.includes("web") || name.includes("ui")) return "frontend";

    // Type-based inference
    if (svcType === "loadbalancer") return "api";
    if (svcType === "externalname") return "external";
    if (svcType === "nodeport") return "api";

    return "microservice";
  }

  /**
   * Build service endpoint string from K8S service data.
   */
  private buildEndpoint(svc: any): string {
    const ports = svc.ports || [];
    const primaryPort = ports[0];
    const ip = svc.cluster_ip || "0.0.0.0";

    if (primaryPort) {
      return `${ip}:${primaryPort.port}`;
    }
    return ip;
  }
}
