import { v4 as uuidv4 } from "uuid";
import {
  ReportType,
  ReportSchedule,
  ReportFormat,
  ScheduleConfig,
} from "../value-objects";
import { ReportGeneratedEvent } from "../events";

export interface ReportSectionConfig {
  type: string;
  enabled: boolean;
  title: string;
}

export interface ReportDefinitionProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  description?: string;
  type: ReportType;
  sections: ReportSectionConfig[];
  schedule: ReportSchedule;
  scheduleConfig?: ScheduleConfig;
  format: ReportFormat;
  recipients: string[];
  notificationChannelIds: string[];
  filters: Record<string, unknown>;
  enabled: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export class ReportDefinition {
  private _domainEvents: unknown[] = [];

  private constructor(private props: ReportDefinitionProps) {}

  static create(params: {
    organizationId: string;
    name: string;
    createdBy: string;
    description?: string;
    type?: ReportType;
    sections?: ReportSectionConfig[];
    schedule?: ReportSchedule;
    scheduleConfig?: ScheduleConfig;
    format?: ReportFormat;
    recipients?: string[];
    notificationChannelIds?: string[];
    filters?: Record<string, unknown>;
    workspaceId?: string;
  }): ReportDefinition {
    const now = new Date();

    return new ReportDefinition({
      id: uuidv4(),
      organizationId: params.organizationId,
      workspaceId: params.workspaceId,
      name: params.name,
      description: params.description,
      type: params.type || ReportType.COMPREHENSIVE,
      sections: params.sections || [],
      schedule: params.schedule || ReportSchedule.ON_DEMAND,
      scheduleConfig: params.scheduleConfig,
      format: params.format || ReportFormat.JSON,
      recipients: params.recipients || [],
      notificationChannelIds: params.notificationChannelIds || [],
      filters: params.filters || {},
      enabled: true,
      createdBy: params.createdBy,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: {
    id: string;
    organizationId: string;
    workspaceId?: string;
    name: string;
    description?: string;
    type: ReportType;
    sections: ReportSectionConfig[];
    schedule: ReportSchedule;
    scheduleConfig?: ScheduleConfig;
    format: ReportFormat;
    recipients: string[];
    notificationChannelIds: string[];
    filters: Record<string, unknown>;
    enabled: boolean;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
  }): ReportDefinition {
    return new ReportDefinition({ ...props });
  }

  // Getters
  get domainEvents(): unknown[] {
    return [...this._domainEvents];
  }

  getId(): string {
    return this.props.id;
  }

  getOrganizationId(): string {
    return this.props.organizationId;
  }

  getWorkspaceId(): string | undefined {
    return this.props.workspaceId;
  }

  getName(): string {
    return this.props.name;
  }

  getDescription(): string | undefined {
    return this.props.description;
  }

  getType(): ReportType {
    return this.props.type;
  }

  getSections(): ReportSectionConfig[] {
    return [...this.props.sections];
  }

  getSchedule(): ReportSchedule {
    return this.props.schedule;
  }

  getScheduleConfig(): ScheduleConfig | undefined {
    return this.props.scheduleConfig
      ? { ...this.props.scheduleConfig }
      : undefined;
  }

  getFormat(): ReportFormat {
    return this.props.format;
  }

  getRecipients(): string[] {
    return [...this.props.recipients];
  }

  getNotificationChannelIds(): string[] {
    return [...this.props.notificationChannelIds];
  }

  getFilters(): Record<string, unknown> {
    return { ...this.props.filters };
  }

  isEnabled(): boolean {
    return this.props.enabled;
  }

  getCreatedBy(): string {
    return this.props.createdBy;
  }

  getCreatedAt(): Date {
    return this.props.createdAt;
  }

  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  // Commands
  update(params: {
    name?: string;
    description?: string;
    type?: ReportType;
    sections?: ReportSectionConfig[];
    schedule?: ReportSchedule;
    scheduleConfig?: ScheduleConfig;
    format?: ReportFormat;
    recipients?: string[];
    notificationChannelIds?: string[];
    filters?: Record<string, unknown>;
  }): void {
    if (params.name !== undefined) {
      this.props.name = params.name;
    }
    if (params.description !== undefined) {
      this.props.description = params.description;
    }
    if (params.type !== undefined) {
      this.props.type = params.type;
    }
    if (params.sections !== undefined) {
      this.props.sections = params.sections;
    }
    if (params.schedule !== undefined) {
      this.props.schedule = params.schedule;
    }
    if (params.scheduleConfig !== undefined) {
      this.props.scheduleConfig = params.scheduleConfig;
    }
    if (params.format !== undefined) {
      this.props.format = params.format;
    }
    if (params.recipients !== undefined) {
      this.props.recipients = params.recipients;
    }
    if (params.notificationChannelIds !== undefined) {
      this.props.notificationChannelIds = params.notificationChannelIds;
    }
    if (params.filters !== undefined) {
      this.props.filters = params.filters;
    }

    this.props.updatedAt = new Date();
  }

  enable(): void {
    this.props.enabled = true;
    this.props.updatedAt = new Date();
  }

  disable(): void {
    this.props.enabled = false;
    this.props.updatedAt = new Date();
  }

  addRecipient(recipient: string): void {
    if (!this.props.recipients.includes(recipient)) {
      this.props.recipients.push(recipient);
      this.props.updatedAt = new Date();
    }
  }

  removeRecipient(recipient: string): void {
    const index = this.props.recipients.indexOf(recipient);
    if (index !== -1) {
      this.props.recipients.splice(index, 1);
      this.props.updatedAt = new Date();
    }
  }

  recordGeneration(
    executionId: string,
    periodStart: Date,
    periodEnd: Date,
    executionTimeMs: number,
  ): void {
    this._domainEvents.push(
      new ReportGeneratedEvent(
        executionId,
        this.props.id,
        this.props.organizationId,
        this.props.type,
        periodStart,
        periodEnd,
        executionTimeMs,
      ),
    );
  }

  clearEvents(): void {
    this._domainEvents = [];
  }
}
