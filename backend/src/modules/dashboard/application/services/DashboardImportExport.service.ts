import {
  Injectable,
  BadRequestException,
  Inject,
  NotFoundException,
} from "@nestjs/common";
import {
  Dashboard,
  DashboardLayout,
  DashboardLayoutType,
  DataSourceType,
  WidgetType,
  VariableType,
  DASHBOARD_REPOSITORY,
  IDashboardRepository,
  WidgetConfigProps,
  DashboardVariableProps,
} from "../../domain";
import { DashboardExportFormat } from "../templates/base.template";

/**
 * Dashboard import result
 */
export interface DashboardImportResult {
  success: boolean;
  dashboardId?: string;
  dashboardName?: string;
  warnings: string[];
  errors: string[];
}

/**
 * Dashboard import options
 */
export interface DashboardImportOptions {
  organizationId: string;
  createdBy: string;
  workspaceId?: string;
  overrideName?: string;
  skipValidation?: boolean;
}

/**
 * Dashboard export options
 */
export interface DashboardExportOptions {
  includeMetadata?: boolean;
  author?: string;
}

/**
 * Export format version
 */
const EXPORT_VERSION = "1.0.0";

@Injectable()
export class DashboardImportExportService {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
  ) {}

  /**
   * Generate export token for a dashboard
   */
  async generateExportToken(
    dashboardId: string,
    organizationId: string,
  ): Promise<{ exportToken: string; dashboardId: string }> {
    const dashboard = await this.dashboardRepository.findById(dashboardId);

    if (!dashboard) {
      throw new BadRequestException(`Dashboard not found: ${dashboardId}`);
    }

    if (dashboard.getOrganizationId() !== organizationId) {
      throw new BadRequestException(`Dashboard not found: ${dashboardId}`);
    }

    const exportToken = dashboard.generateExportToken();
    await this.dashboardRepository.save(dashboard);

    return {
      exportToken,
      dashboardId: dashboard.getId(),
    };
  }

  /**
   * Regenerate export token (invalidates old token)
   */
  async regenerateExportToken(
    dashboardId: string,
    organizationId: string,
  ): Promise<{ exportToken: string; dashboardId: string }> {
    const dashboard = await this.dashboardRepository.findById(dashboardId);

    if (!dashboard) {
      throw new BadRequestException(`Dashboard not found: ${dashboardId}`);
    }

    if (dashboard.getOrganizationId() !== organizationId) {
      throw new BadRequestException(`Dashboard not found: ${dashboardId}`);
    }

    const exportToken = dashboard.regenerateExportToken();
    await this.dashboardRepository.save(dashboard);

    return {
      exportToken,
      dashboardId: dashboard.getId(),
    };
  }

  /**
   * Export dashboard by export token (no auth required)
   */
  async exportByToken(token: string): Promise<DashboardExportFormat> {
    const dashboard = await this.dashboardRepository.findByExportToken(token);

    if (!dashboard) {
      throw new BadRequestException(`Invalid or expired export token`);
    }

    return this.buildExportFormat(dashboard, { includeMetadata: true });
  }

  /**
   * Export a dashboard to JSON format
   */
  async exportDashboard(
    dashboardId: string,
    organizationId: string,
    options: DashboardExportOptions = {},
  ): Promise<DashboardExportFormat> {
    const dashboard = await this.dashboardRepository.findById(dashboardId);

    if (!dashboard) {
      throw new BadRequestException(`Dashboard not found: ${dashboardId}`);
    }

    if (dashboard.getOrganizationId() !== organizationId) {
      throw new BadRequestException(`Dashboard not found: ${dashboardId}`);
    }

    return this.buildExportFormat(dashboard, options);
  }

  /**
   * Build export format from dashboard
   */
  private buildExportFormat(
    dashboard: Dashboard,
    options: DashboardExportOptions = {},
  ): DashboardExportFormat {
    const exportData: DashboardExportFormat = {
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      dashboard: {
        name: dashboard.getName(),
        description: dashboard.getDescription(),
        layout: dashboard.getLayout(),
        widgets: dashboard.getWidgets(),
        variables: dashboard.getVariables(),
        timeRange: dashboard.getTimeRange(),
        refreshInterval: dashboard.getRefreshInterval(),
        tags: dashboard.getTags(),
      },
    };

    if (options.includeMetadata) {
      exportData.metadata = {
        source: "TelemetryFlow",
        author: options.author || dashboard.getCreatedBy(),
      };
    }

    return exportData;
  }

  /**
   * Export multiple dashboards to JSON format
   */
  async exportDashboards(
    dashboardIds: string[],
    organizationId: string,
    options: DashboardExportOptions = {},
  ): Promise<DashboardExportFormat[]> {
    const exports: DashboardExportFormat[] = [];

    for (const id of dashboardIds) {
      try {
        const exported = await this.exportDashboard(
          id,
          organizationId,
          options,
        );
        exports.push(exported);
      } catch {
        // Skip dashboards that can't be exported
      }
    }

    return exports;
  }

  /**
   * Import a dashboard from JSON format
   */
  async importDashboard(
    data: unknown,
    options: DashboardImportOptions,
  ): Promise<DashboardImportResult> {
    const result: DashboardImportResult = {
      success: false,
      warnings: [],
      errors: [],
    };

    try {
      // Validate input
      const exportData = this.validateImportData(data, result);
      if (!exportData) {
        return result;
      }

      // Check version compatibility
      if (!this.isVersionCompatible(exportData.version)) {
        result.warnings.push(
          `Import version ${exportData.version} may not be fully compatible with current version ${EXPORT_VERSION}`,
        );
      }

      // Determine dashboard name
      const dashboardName = options.overrideName || exportData.dashboard.name;

      // Check for duplicate name
      const exists = await this.dashboardRepository.existsByName(
        options.organizationId,
        dashboardName,
      );

      if (exists) {
        result.errors.push(
          `Dashboard with name "${dashboardName}" already exists`,
        );
        return result;
      }

      // Validate widgets
      const validatedWidgets = this.validateWidgets(
        exportData.dashboard.widgets,
        result,
      );

      // Validate variables
      const validatedVariables = this.validateVariables(
        exportData.dashboard.variables,
        result,
      );

      // Validate layout
      const validatedLayout = this.validateLayout(
        exportData.dashboard.layout,
        result,
      );

      // Create the dashboard
      const dashboard = Dashboard.create({
        organizationId: options.organizationId,
        name: dashboardName,
        createdBy: options.createdBy,
        description: exportData.dashboard.description,
        workspaceId: options.workspaceId,
        layout: validatedLayout,
        widgets: validatedWidgets,
        variables: validatedVariables,
        timeRange: exportData.dashboard.timeRange || {
          from: "now-1h",
          to: "now",
        },
        refreshInterval: exportData.dashboard.refreshInterval || 0,
        tags: exportData.dashboard.tags || [],
        isPublic: false,
      });

      // Save dashboard
      await this.dashboardRepository.save(dashboard);

      result.success = true;
      result.dashboardId = dashboard.getId();
      result.dashboardName = dashboard.getName();

      return result;
    } catch (error) {
      result.errors.push(
        `Import failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      return result;
    }
  }

  /**
   * Import multiple dashboards from JSON array
   */
  async importDashboards(
    dataArray: unknown[],
    options: DashboardImportOptions,
  ): Promise<DashboardImportResult[]> {
    const results: DashboardImportResult[] = [];

    for (let i = 0; i < dataArray.length; i++) {
      const data = dataArray[i];
      const importOptions = { ...options };

      // If there are multiple dashboards, append index to avoid name conflicts
      if (dataArray.length > 1 && !importOptions.overrideName) {
        const name = (data as DashboardExportFormat)?.dashboard?.name;
        if (name) {
          importOptions.overrideName = `${name} (${i + 1})`;
        }
      }

      const result = await this.importDashboard(data, importOptions);
      results.push(result);
    }

    return results;
  }

  /**
   * Validate and parse import data
   */
  private validateImportData(
    data: unknown,
    result: DashboardImportResult,
  ): DashboardExportFormat | null {
    if (!data || typeof data !== "object") {
      result.errors.push("Invalid import data: expected JSON object");
      return null;
    }

    const exportData = data as DashboardExportFormat;

    if (!exportData.dashboard) {
      result.errors.push('Invalid import data: missing "dashboard" field');
      return null;
    }

    if (!exportData.dashboard.name) {
      result.errors.push("Invalid import data: missing dashboard name");
      return null;
    }

    if (!exportData.version) {
      result.warnings.push("Missing version field, assuming latest version");
      exportData.version = EXPORT_VERSION;
    }

    return exportData;
  }

  /**
   * Check if import version is compatible
   */
  private isVersionCompatible(version: string): boolean {
    const [major] = version.split(".");
    const [currentMajor] = EXPORT_VERSION.split(".");
    return major === currentMajor;
  }

  /**
   * Validate widgets
   */
  private validateWidgets(
    widgets: WidgetConfigProps[] | undefined,
    result: DashboardImportResult,
  ): WidgetConfigProps[] {
    if (!widgets || !Array.isArray(widgets)) {
      return [];
    }

    const validWidgets: WidgetConfigProps[] = [];

    for (let i = 0; i < widgets.length; i++) {
      const widget = widgets[i];

      if (!widget.id) {
        result.warnings.push(`Widget ${i}: missing ID, generating new one`);
        widget.id = `widget-${Date.now()}-${i}`;
      }

      if (!widget.title) {
        result.warnings.push(`Widget ${i}: missing title`);
        widget.title = `Widget ${i + 1}`;
      }

      if (!widget.type) {
        result.warnings.push(`Widget ${i}: missing type, skipping`);
        continue;
      }

      if (!widget.position) {
        result.warnings.push(`Widget ${i}: missing position, using default`);
        widget.position = { x: 0, y: i * 4, w: 12, h: 4 };
      }

      validWidgets.push(widget);
    }

    return validWidgets;
  }

  /**
   * Validate variables
   */
  private validateVariables(
    variables: DashboardVariableProps[] | undefined,
    result: DashboardImportResult,
  ): DashboardVariableProps[] {
    if (!variables || !Array.isArray(variables)) {
      return [];
    }

    const validVariables: DashboardVariableProps[] = [];

    for (let i = 0; i < variables.length; i++) {
      const variable = variables[i];

      if (!variable.name) {
        result.warnings.push(`Variable ${i}: missing name, skipping`);
        continue;
      }

      if (!variable.type) {
        result.warnings.push(`Variable ${i}: missing type, skipping`);
        continue;
      }

      validVariables.push(variable);
    }

    return validVariables;
  }

  /**
   * Validate layout
   */
  private validateLayout(
    layout: { type: DashboardLayoutType; columns?: number } | undefined,
    result: DashboardImportResult,
  ): DashboardLayout {
    if (!layout) {
      result.warnings.push("Missing layout, using default grid layout");
      return { type: DashboardLayoutType.GRID, columns: 24 };
    }

    if (!layout.type) {
      result.warnings.push("Missing layout type, using grid");
      layout.type = DashboardLayoutType.GRID;
    }

    return {
      type: layout.type,
      columns: layout.columns || 24,
    };
  }

  /**
   * Generate a sample export format for documentation
   */
  getSampleExportFormat(): DashboardExportFormat {
    return {
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      dashboard: {
        name: "Sample Dashboard",
        description: "A sample dashboard for import/export",
        layout: { type: DashboardLayoutType.GRID, columns: 24 },
        widgets: [
          {
            id: "widget-1",
            title: "Sample Widget",
            type: WidgetType.STAT,
            position: { x: 0, y: 0, w: 6, h: 3 },
            queries: [
              {
                dataSource: DataSourceType.PROMETHEUS,
                query: "up",
                refId: "A",
              },
            ],
          },
        ],
        variables: [
          {
            name: "instance",
            type: VariableType.QUERY,
            label: "Instance",
            query: "label_values(up, instance)",
          },
        ],
        timeRange: { from: "now-1h", to: "now" },
        refreshInterval: 30,
        tags: ["sample", "example"],
      },
      metadata: {
        source: "TelemetryFlow",
        author: "system",
        category: "custom",
      },
    };
  }
}
