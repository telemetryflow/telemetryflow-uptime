import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import { AlertInstance } from "@/modules/alerting/domain/aggregates/AlertInstance";
import { AlertSeverity } from "@/modules/alerting/domain/value-objects/AlertCondition";
import {
  INCIDENT_REPOSITORY,
  IIncidentRepository,
} from "../../domain/repositories/IIncidentRepository";
import { Incident, IncidentSeverity } from "../../domain/aggregates/Incident";

function mapSeverity(s: AlertSeverity): IncidentSeverity {
  switch (String(s).toLowerCase()) {
    case "critical":
      return IncidentSeverity.CRITICAL;
    case "warning":
      return IncidentSeverity.WARNING;
    default:
      return IncidentSeverity.INFO;
  }
}

export interface CorrelationResult {
  created: number;
  updated: number;
  activeAlerts: number;
}

/**
 * Correlates firing alert instances into first-class IRM incidents.
 *
 * Alerts that share a correlation key (currently the alert rule id — all firing
 * occurrences of one rule collapse into one incident) fold into a single
 * incident, so on-call, MTTA/MTTR and ITSM sync anchor on one record instead of
 * a storm of individual alerts.
 *
 * Pull-based for now (reads alerting's exported AlertInstance repository) so it
 * stays additive; a later wave flips this to event-driven when alerting starts
 * publishing AlertTriggered/AlertResolved.
 */
@Injectable()
export class IncidentCorrelationService {
  private readonly logger = new Logger(IncidentCorrelationService.name);

  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstances: IAlertInstanceRepository,
    @Inject(INCIDENT_REPOSITORY)
    private readonly incidents: IIncidentRepository,
  ) {}

  async correlate(organizationId: string): Promise<CorrelationResult> {
    const active = await this.alertInstances.findActiveByOrganization(organizationId);

    // Group active alerts by their FINGERPRINT (rule + labels) — the canonical
    // alert identity. This makes Incident.correlationKey == AlertInstance
    // fingerprint, so a distinct alert identity maps to one incident and, in
    // turn, one fingerprint-deduped RCA (the alert → incident → RCA chain uses
    // the SAME key). Grouping by rule id alone collapsed distinct problems
    // (e.g. High CPU on different hosts) into a single incident.
    const byKey = new Map<string, AlertInstance[]>();
    for (const ai of active) {
      const key = ai.getFingerprint();
      const bucket = byKey.get(key) ?? [];
      bucket.push(ai);
      byKey.set(key, bucket);
    }

    let created = 0;
    let updated = 0;

    for (const [key, instances] of byKey) {
      let incident = await this.incidents.findOpenByCorrelationKey(organizationId, key);

      if (!incident) {
        const first = instances[0];
        incident = Incident.create({
          organizationId,
          correlationKey: key,
          title: first.getTitle(),
          severity: mapSeverity(first.getSeverity()),
          alertInstanceId: first.getId(),
          seenAt: first.getFiredAt(),
        });
        for (const rest of instances.slice(1)) {
          incident.linkAlert(rest.getId(), mapSeverity(rest.getSeverity()), rest.getFiredAt());
        }
        created++;
      } else {
        for (const ai of instances) {
          incident.linkAlert(ai.getId(), mapSeverity(ai.getSeverity()), ai.getFiredAt());
        }
        updated++;
      }

      await this.incidents.save(incident);
    }

    this.logger.debug(
      `Correlation for org ${organizationId}: ${active.length} active alerts → ${created} created, ${updated} updated`,
    );
    return { created, updated, activeAlerts: active.length };
  }
}
