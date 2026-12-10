import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

import { OrganizationCreatedEvent } from '../../domain/events/OrganizationCreated.event';
import { RetentionPolicyEntity } from '../../../retention/infrastructure/persistence/entities/RetentionPolicy.entity';
import { ReportDefinitionEntity } from '../../../reporting/infrastructure/entities/ReportDefinition.entity';

/**
 * System UUID used as `createdBy` for records provisioned automatically
 * (not created by a real user).
 */
const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';

// ── Default Retention Policies ────────────────────────────────────────────────

interface RetentionPolicyDef {
  name: string;
  description: string;
  dataType: string;
  retentionDays: number;
}

const DEFAULT_RETENTION_POLICIES: RetentionPolicyDef[] = [
  {
    name: 'Metrics Retention',
    description: 'Default retention policy for metrics time-series data',
    dataType: 'metrics',
    retentionDays: 90,
  },
  {
    name: 'Logs Retention',
    description: 'Default retention policy for log entries',
    dataType: 'logs',
    retentionDays: 30,
  },
  {
    name: 'Traces Retention',
    description: 'Default retention policy for distributed traces',
    dataType: 'traces',
    retentionDays: 30,
  },
  {
    name: 'Exemplars Retention',
    description: 'Default retention policy for metric exemplar data',
    dataType: 'exemplars',
    retentionDays: 14,
  },
  {
    name: 'Alerts Retention',
    description: 'Default retention policy for alert instances and history',
    dataType: 'alerts',
    retentionDays: 90,
  },
  {
    name: 'Uptime Retention',
    description: 'Default retention policy for uptime monitor check results',
    dataType: 'uptime',
    retentionDays: 90,
  },
  {
    name: 'Audit Logs Retention',
    description: 'Default retention policy for audit log entries',
    dataType: 'audit_logs',
    retentionDays: 90,
  },
  {
    name: 'Kubernetes Metrics Retention',
    description: 'Default retention policy for Kubernetes cluster metrics',
    dataType: 'kubernetes_metrics',
    retentionDays: 30,
  },
  {
    name: 'LLM Usage Retention',
    description: 'Default retention policy for LLM usage and token data',
    dataType: 'llm_usage_raw',
    retentionDays: 90,
  },
  {
    name: 'Network Map Connections Retention',
    description: 'Default retention policy for network map connection metrics',
    dataType: 'network_map_connection_metrics',
    retentionDays: 30,
  },
  {
    name: 'Network Map Traffic Retention',
    description: 'Default retention policy for network map traffic metrics',
    dataType: 'network_map_traffic',
    retentionDays: 30,
  },
  {
    name: 'Service Map Metrics Retention',
    description: 'Default retention policy for service map dependency metrics',
    dataType: 'service_map_metrics',
    retentionDays: 30,
  },
  {
    name: 'Signal Correlations Retention',
    description: 'Default retention policy for cross-signal correlation data',
    dataType: 'signal_correlations',
    retentionDays: 7,
  },
  {
    name: 'VM Metrics Retention',
    description: 'Default retention policy for virtual machine metrics',
    dataType: 'vm_metrics',
    retentionDays: 30,
  },
];

// ── Default Report Definitions ────────────────────────────────────────────────

interface ReportSectionDef {
  type: string;
  enabled: boolean;
  title: string;
}

interface ReportDefinitionDef {
  name: string;
  description: string;
  type: string;
  sections: ReportSectionDef[];
  schedule: string;
  scheduleConfig: Record<string, unknown>;
}

const DEFAULT_REPORT_DEFINITIONS: ReportDefinitionDef[] = [
  {
    name: 'Daily Uptime Summary',
    description: 'Daily summary of uptime monitor status and recent incidents',
    type: 'uptime',
    sections: [
      { type: 'uptime', enabled: true, title: 'Uptime Monitors' },
      { type: 'reliability', enabled: true, title: 'Reliability Overview' },
      { type: 'alerting', enabled: true, title: 'Active Alerts' },
    ],
    schedule: 'daily',
    scheduleConfig: { hour: 8, timezone: 'UTC' },
  },
  {
    name: 'Weekly Observability Report',
    description: 'Weekly summary covering reliability, utilization, and alerting across your infrastructure',
    type: 'observability',
    sections: [
      { type: 'reliability', enabled: true, title: 'Reliability Overview' },
      { type: 'utilization', enabled: true, title: 'Resource Utilization' },
      { type: 'alerting', enabled: true, title: 'Alerting Summary' },
      { type: 'uptime', enabled: true, title: 'Uptime Overview' },
    ],
    schedule: 'weekly',
    scheduleConfig: { dayOfWeek: 1, hour: 8, timezone: 'UTC' },
  },
  {
    name: 'Monthly Executive Report',
    description: 'Monthly executive summary of platform health, reliability, and team activity',
    type: 'executive',
    sections: [
      { type: 'reliability', enabled: true, title: 'Reliability Overview' },
      { type: 'utilization', enabled: true, title: 'Resource Utilization' },
      { type: 'alerting', enabled: true, title: 'Alerting Summary' },
      { type: 'uptime', enabled: true, title: 'Uptime Overview' },
      { type: 'user_management', enabled: true, title: 'User Activity' },
    ],
    schedule: 'monthly',
    scheduleConfig: { dayOfMonth: 1, hour: 8, timezone: 'UTC' },
  },
];

// ── Handler ───────────────────────────────────────────────────────────────────

/**
 * OrganizationProvisioningHandler
 *
 * Listens to OrganizationCreatedEvent and automatically provisions:
 *  1. Default retention policies (14 data types)
 *  2. Default scheduled report definitions (Daily, Weekly, Monthly)
 *
 * This ensures every new organization is immediately functional without
 * requiring manual configuration by an admin.
 *
 * Idempotent: skips records that already exist (by dataType or report name)
 * so it is safe to re-run if the event is replayed.
 */
@EventsHandler(OrganizationCreatedEvent)
@Injectable()
export class OrganizationProvisioningHandler
  implements IEventHandler<OrganizationCreatedEvent>
{
  private readonly logger = new Logger(OrganizationProvisioningHandler.name);

  constructor(
    @InjectRepository(RetentionPolicyEntity)
    private readonly retentionPolicyRepo: Repository<RetentionPolicyEntity>,
    @InjectRepository(ReportDefinitionEntity)
    private readonly reportDefinitionRepo: Repository<ReportDefinitionEntity>,
  ) {}

  async handle(event: OrganizationCreatedEvent): Promise<void> {
    const { organizationId, name } = event;

    this.logger.log(
      `Provisioning defaults for new organization "${name}" (${organizationId})`,
    );

    const [retentionResult, reportsResult] = await Promise.allSettled([
      this.provisionRetentionPolicies(organizationId),
      this.provisionReportDefinitions(organizationId),
    ]);

    if (retentionResult.status === 'rejected') {
      this.logger.error(
        `Retention policy provisioning failed for org ${organizationId}: ${retentionResult.reason}`,
      );
    }

    if (reportsResult.status === 'rejected') {
      this.logger.error(
        `Report definition provisioning failed for org ${organizationId}: ${reportsResult.reason}`,
      );
    }

    this.logger.log(
      `Default provisioning complete for organization "${name}" (${organizationId})`,
    );
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  private async provisionRetentionPolicies(organizationId: string): Promise<void> {
    const existing = await this.retentionPolicyRepo.find({
      where: { organizationId },
      select: ['dataType'],
    });
    const existingTypes = new Set(existing.map((p) => p.dataType));

    const toCreate = DEFAULT_RETENTION_POLICIES
      .filter((def) => !existingTypes.has(def.dataType))
      .map((def) =>
        this.retentionPolicyRepo.create({
          id: uuidv4(),
          organizationId,
          name: def.name,
          description: def.description,
          dataType: def.dataType,
          retentionDays: def.retentionDays,
          archiveEnabled: false,
          archiveDestination: null,
          filters: null,
          isDefault: true,
          isActive: true,
          lastEnforcedAt: null,
        }),
      );

    if (toCreate.length === 0) {
      this.logger.debug(
        `Retention policies already exist for org ${organizationId}, skipping`,
      );
      return;
    }

    await this.retentionPolicyRepo.save(toCreate);
    this.logger.log(
      `Created ${toCreate.length} default retention policies for org ${organizationId}`,
    );
  }

  private async provisionReportDefinitions(organizationId: string): Promise<void> {
    const existing = await this.reportDefinitionRepo.find({
      where: { organizationId },
      select: ['name'],
    });
    const existingNames = new Set(existing.map((r) => r.name));

    const toCreate = DEFAULT_REPORT_DEFINITIONS
      .filter((def) => !existingNames.has(def.name))
      .map((def) =>
        this.reportDefinitionRepo.create({
          id: uuidv4(),
          organizationId,
          workspaceId: null,
          name: def.name,
          description: def.description,
          type: def.type,
          sections: def.sections,
          schedule: def.schedule,
          scheduleConfig: def.scheduleConfig,
          format: 'json',
          recipients: [],
          notificationChannelIds: [],
          filters: {},
          enabled: true,
          createdBy: SYSTEM_USER_ID,
        }),
      );

    if (toCreate.length === 0) {
      this.logger.debug(
        `Report definitions already exist for org ${organizationId}, skipping`,
      );
      return;
    }

    await this.reportDefinitionRepo.save(toCreate);
    this.logger.log(
      `Created ${toCreate.length} default report definitions for org ${organizationId}`,
    );
  }
}
