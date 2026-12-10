import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  INCIDENT_REPOSITORY,
  IIncidentRepository,
  FindIncidentsOptions,
} from "../../domain/repositories/IIncidentRepository";
import { Incident, IncidentStatus } from "../../domain/aggregates/Incident";
import { PostmortemService } from "./Postmortem.service";

export interface IncidentSummary {
  /** Open (unacknowledged) incidents. */
  open: number;
  /** Acknowledged but not resolved. */
  acknowledged: number;
  /** Resolved incidents. */
  resolved: number;
  /** Non-resolved incidents (open + acknowledged). */
  active: number;
  /** Total incidents across all statuses. */
  total: number;
}

export interface IncidentDto {
  id: string;
  correlationKey: string;
  title: string;
  severity: string;
  status: string;
  alertCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

function toDto(i: Incident): IncidentDto {
  return {
    id: i.id,
    correlationKey: i.correlationKey,
    title: i.title,
    severity: i.severity,
    status: i.status,
    alertCount: i.alertCount,
    firstSeenAt: i.firstSeenAt.toISOString(),
    lastSeenAt: i.lastSeenAt.toISOString(),
    acknowledgedAt: i.acknowledgedAt ? i.acknowledgedAt.toISOString() : null,
    resolvedAt: i.resolvedAt ? i.resolvedAt.toISOString() : null,
  };
}

/**
 * IRM (Incident Response Management) read-side application service. Serves the
 * incident summary + list from the IRM-owned Incident aggregate (populated by
 * IncidentCorrelationService).
 */
@Injectable()
export class IncidentResponseService {
  constructor(
    @Inject(INCIDENT_REPOSITORY)
    private readonly incidents: IIncidentRepository,
    private readonly postmortemService: PostmortemService,
  ) {}

  async getIncidentSummary(organizationId: string): Promise<IncidentSummary> {
    const counts = await this.incidents.countByStatus(organizationId);
    const open = counts[IncidentStatus.OPEN] ?? 0;
    const acknowledged = counts[IncidentStatus.ACKNOWLEDGED] ?? 0;
    const resolved = counts[IncidentStatus.RESOLVED] ?? 0;
    return {
      open,
      acknowledged,
      resolved,
      active: open + acknowledged,
      total: open + acknowledged + resolved,
    };
  }

  async listIncidents(
    organizationId: string,
    options?: FindIncidentsOptions,
  ): Promise<{ items: IncidentDto[]; total: number }> {
    const { items, total } = await this.incidents.findByOrganization(
      organizationId,
      options,
    );
    return { items: items.map(toDto), total };
  }

  /** Load an org-scoped incident or throw NotFound. */
  private async loadOwned(organizationId: string, id: string): Promise<Incident> {
    const incident = await this.incidents.findById(id);
    if (!incident || incident.organizationId !== organizationId) {
      throw new NotFoundException(`Incident ${id} not found`);
    }
    return incident;
  }

  async acknowledgeIncident(organizationId: string, id: string): Promise<IncidentDto> {
    const incident = await this.loadOwned(organizationId, id);
    incident.acknowledge();
    await this.incidents.save(incident);
    return toDto(incident);
  }

  async resolveIncident(organizationId: string, id: string): Promise<IncidentDto> {
    const incident = await this.loadOwned(organizationId, id);
    // resolve() unconditionally transitions the aggregate to RESOLVED, so a
    // prior non-resolved status means this call is the genuine open→resolved
    // transition (not a re-resolve).
    const wasResolved = incident.status === IncidentStatus.RESOLVED;
    incident.resolve();
    await this.incidents.save(incident);

    // On the genuine transition, draft a postmortem for each linked alert
    // instance (the alerting `/alert-instances/:id/resolve` path already covers
    // its own resolves via AlertResolvedEvent; this closes the IRM-lifecycle
    // resolve path). Fire-and-forget — autoDraftOnResolve never throws, so it
    // can't break the resolve response.
    if (!wasResolved) {
      for (const instanceId of incident.alertInstanceIds) {
        void this.postmortemService.autoDraftOnResolve(
          instanceId,
          organizationId,
        );
      }
    }
    return toDto(incident);
  }
}
