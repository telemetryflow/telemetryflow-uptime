import * as crypto from "crypto";
import {
  DashboardId,
  DashboardLayoutType,
  WidgetConfig,
  WidgetConfigProps,
  DashboardVariable,
  DashboardVariableProps,
} from "../value-objects";
import { DashboardCreatedEvent, DashboardUpdatedEvent } from "../events";
import { DomainError } from "@/shared/errors";

export interface DashboardLayout {
  type: DashboardLayoutType;
  columns?: number;
}

/**
 * Time Range Presets
 */
export interface TimeRange {
  from: string; // e.g., "now-1h", "2024-01-01T00:00:00Z"
  to: string; // e.g., "now", "2024-01-01T23:59:59Z"
}

/**
 * Dashboard Props
 */
export interface DashboardProps {
  id: DashboardId;
  organizationId: string;
  workspaceId?: string;
  name: string;
  description?: string;
  layout: DashboardLayout;
  widgets: WidgetConfig[];
  variables: DashboardVariable[];
  timeRange: TimeRange;
  refreshInterval: number; // in seconds, 0 = manual
  tags: string[];
  isPublic: boolean;
  publicToken?: string;
  exportToken?: string;
  isFavorite: boolean;
  version: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export class Dashboard {
  private _domainEvents: unknown[] = [];

  private constructor(private props: DashboardProps) {}

  static create(params: {
    organizationId: string;
    name: string;
    createdBy: string;
    description?: string;
    workspaceId?: string;
    layout?: DashboardLayout;
    widgets?: WidgetConfigProps[];
    variables?: DashboardVariableProps[];
    timeRange?: TimeRange;
    refreshInterval?: number;
    tags?: string[];
    isPublic?: boolean;
  }): Dashboard {
    const now = new Date();
    const widgets = (params.widgets || []).map((w) => WidgetConfig.create(w));
    const variables = (params.variables || []).map((v) =>
      DashboardVariable.create(v),
    );

    const dashboard = new Dashboard({
      id: DashboardId.generate(),
      organizationId: params.organizationId,
      workspaceId: params.workspaceId,
      name: params.name,
      description: params.description,
      layout: params.layout || { type: DashboardLayoutType.GRID, columns: 24 },
      widgets,
      variables,
      timeRange: params.timeRange || { from: "now-1h", to: "now" },
      refreshInterval: params.refreshInterval || 0,
      tags: params.tags || [],
      isPublic: params.isPublic || false,
      isFavorite: false,
      version: 1,
      createdBy: params.createdBy,
      createdAt: now,
      updatedAt: now,
    });

    dashboard._domainEvents.push(
      new DashboardCreatedEvent(
        dashboard.getId(),
        params.organizationId,
        params.name,
        params.createdBy,
        now,
      ),
    );

    return dashboard;
  }

  static reconstitute(props: {
    id: DashboardId;
    organizationId: string;
    workspaceId?: string;
    name: string;
    description?: string;
    layout: DashboardLayout;
    widgets: WidgetConfigProps[];
    variables: DashboardVariableProps[];
    timeRange: TimeRange;
    refreshInterval: number;
    tags: string[];
    isPublic: boolean;
    publicToken?: string;
    exportToken?: string;
    isFavorite: boolean;
    version: number;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
  }): Dashboard {
    return new Dashboard({
      ...props,
      widgets: props.widgets.map((w) => WidgetConfig.create(w)),
      variables: props.variables.map((v) => DashboardVariable.create(v)),
    });
  }

  // Getters
  get domainEvents(): unknown[] {
    return [...this._domainEvents];
  }

  getId(): string {
    return this.props.id.toString();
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

  getLayout(): DashboardLayout {
    return { ...this.props.layout };
  }

  getWidgets(): WidgetConfigProps[] {
    return this.props.widgets.map((w) => w.toJSON());
  }

  getVariables(): DashboardVariableProps[] {
    return this.props.variables.map((v) => v.toJSON());
  }

  getTimeRange(): TimeRange {
    return { ...this.props.timeRange };
  }

  getRefreshInterval(): number {
    return this.props.refreshInterval;
  }

  getTags(): string[] {
    return [...this.props.tags];
  }

  isPublic(): boolean {
    return this.props.isPublic;
  }

  getPublicToken(): string | undefined {
    return this.props.publicToken;
  }

  getExportToken(): string | undefined {
    return this.props.exportToken;
  }

  isFavorite(): boolean {
    return this.props.isFavorite;
  }

  getVersion(): number {
    return this.props.version;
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
  update(
    params: {
      name?: string;
      description?: string;
      layout?: DashboardLayout;
      widgets?: WidgetConfigProps[];
      variables?: DashboardVariableProps[];
      timeRange?: TimeRange;
      refreshInterval?: number;
      tags?: string[];
    },
    updatedBy: string,
  ): void {
    const changes: string[] = [];

    if (params.name !== undefined && params.name !== this.props.name) {
      this.props.name = params.name;
      changes.push("name");
    }
    if (params.description !== undefined) {
      this.props.description = params.description;
      changes.push("description");
    }
    if (params.layout !== undefined) {
      this.props.layout = params.layout;
      changes.push("layout");
    }
    if (params.widgets !== undefined) {
      this.props.widgets = params.widgets.map((w) => WidgetConfig.create(w));
      changes.push("widgets");
    }
    if (params.variables !== undefined) {
      this.props.variables = params.variables.map((v) =>
        DashboardVariable.create(v),
      );
      changes.push("variables");
    }
    if (params.timeRange !== undefined) {
      this.props.timeRange = params.timeRange;
      changes.push("timeRange");
    }
    if (params.refreshInterval !== undefined) {
      this.props.refreshInterval = params.refreshInterval;
      changes.push("refreshInterval");
    }
    if (params.tags !== undefined) {
      this.props.tags = params.tags;
      changes.push("tags");
    }

    if (changes.length > 0) {
      this.props.version += 1;
      this.props.updatedAt = new Date();

      this._domainEvents.push(
        new DashboardUpdatedEvent(
          this.getId(),
          this.props.organizationId,
          updatedBy,
          changes,
          this.props.updatedAt,
        ),
      );
    }
  }

  addWidget(widget: WidgetConfigProps): void {
    this.props.widgets.push(WidgetConfig.create(widget));
    this.props.version += 1;
    this.props.updatedAt = new Date();
  }

  updateWidget(widgetId: string, updates: Partial<WidgetConfigProps>): void {
    const index = this.props.widgets.findIndex((w) => w.getId() === widgetId);
    if (index === -1) {
      throw new DomainError(`Widget not found: ${widgetId}`, "WIDGET_NOT_FOUND");
    }

    const existing = this.props.widgets[index].toJSON();
    this.props.widgets[index] = WidgetConfig.create({
      ...existing,
      ...updates,
    });
    this.props.version += 1;
    this.props.updatedAt = new Date();
  }

  removeWidget(widgetId: string): void {
    const index = this.props.widgets.findIndex((w) => w.getId() === widgetId);
    if (index === -1) {
      throw new DomainError(`Widget not found: ${widgetId}`, "WIDGET_NOT_FOUND");
    }

    this.props.widgets.splice(index, 1);
    this.props.version += 1;
    this.props.updatedAt = new Date();
  }

  makePublic(): string {
    if (this.props.isPublic && this.props.publicToken) {
      return this.props.publicToken;
    }

    this.props.isPublic = true;
    this.props.publicToken = this.generatePublicToken();
    this.props.updatedAt = new Date();

    return this.props.publicToken;
  }

  makePrivate(): void {
    this.props.isPublic = false;
    this.props.publicToken = undefined;
    this.props.updatedAt = new Date();
  }

  toggleFavorite(): void {
    this.props.isFavorite = !this.props.isFavorite;
    this.props.updatedAt = new Date();
  }

  /**
   * Generate or get existing export token for dashboard download/export
   */
  generateExportToken(): string {
    if (this.props.exportToken) {
      return this.props.exportToken;
    }

    this.props.exportToken = this.generateUniqueToken();
    this.props.updatedAt = new Date();

    return this.props.exportToken;
  }

  /**
   * Regenerate export token (invalidates old token)
   */
  regenerateExportToken(): string {
    this.props.exportToken = this.generateUniqueToken();
    this.props.updatedAt = new Date();
    return this.props.exportToken;
  }

  /**
   * Revoke export token
   */
  revokeExportToken(): void {
    this.props.exportToken = undefined;
    this.props.updatedAt = new Date();
  }

  private generateUniqueToken(): string {
    return crypto.randomBytes(32).toString("base64url");
  }

  private generatePublicToken(): string {
    return crypto.randomBytes(32).toString("base64url");
  }

  clearEvents(): void {
    this._domainEvents = [];
  }
}
