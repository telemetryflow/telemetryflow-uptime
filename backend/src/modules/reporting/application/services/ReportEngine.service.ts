import { Injectable, Logger, BadRequestException } from "@nestjs/common";
import {
  UtilizationSectionService,
  ReliabilitySectionService,
  AlertingSectionService,
  UserManagementSectionService,
  UptimeSectionService,
} from "./sections";
import type { ReportSectionResult } from "./sections";
import type { ReportSectionConfig } from "../../domain/aggregates";

@Injectable()
export class ReportEngineService {
  private readonly logger = new Logger(ReportEngineService.name);

  constructor(
    private readonly utilizationSection: UtilizationSectionService,
    private readonly reliabilitySection: ReliabilitySectionService,
    private readonly alertingSection: AlertingSectionService,
    private readonly userManagementSection: UserManagementSectionService,
    private readonly uptimeSection: UptimeSectionService,
  ) {}

  async generateReport(
    organizationId: string,
    sections: ReportSectionConfig[],
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<{
    sections: ReportSectionResult[];
    generatedAt: string;
    periodStart: string;
    periodEnd: string;
  }> {
    this.logger.log(
      `Generating report with ${sections.length} sections for org ${organizationId}`,
    );
    const startTime = Date.now();

    const enabledSections = sections.filter((s) => s.enabled);
    const results: ReportSectionResult[] = [];

    for (const section of enabledSections) {
      try {
        const result = await this.generateSection(
          section.type,
          organizationId,
          periodStart,
          periodEnd,
          filters,
        );
        results.push(result);
      } catch (error) {
        this.logger.error(
          `Failed to generate section ${section.type}: ${error}`,
        );
        // Do NOT surface the raw error — it may embed table/column names, SQL
        // fragments, or connection details, and the report can be emailed to
        // external recipients. Full detail is logged above, server-side only.
        results.push({
          type: section.type,
          title: section.title,
          metrics: [],
          charts: [],
          tables: [
            {
              title: "Error",
              columns: [{ key: "message", title: "Message" }],
              rows: [
                {
                  message:
                    "This section could not be generated. Contact your administrator.",
                },
              ],
            },
          ],
        });
      }
    }

    const elapsed = Date.now() - startTime;
    this.logger.log(`Report generation completed in ${elapsed}ms`);

    return {
      sections: results,
      generatedAt: new Date().toISOString(),
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
    };
  }

  private async generateSection(
    type: string,
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    switch (type) {
      case "utilization":
        return this.utilizationSection.generate(
          organizationId,
          periodStart,
          periodEnd,
          filters,
        );
      case "reliability":
        return this.reliabilitySection.generate(
          organizationId,
          periodStart,
          periodEnd,
          filters,
        );
      case "alerting":
        return this.alertingSection.generate(
          organizationId,
          periodStart,
          periodEnd,
          filters,
        );
      case "user_management":
        return this.userManagementSection.generate(
          organizationId,
          periodStart,
          periodEnd,
          filters,
        );
      case "uptime":
        return this.uptimeSection.generate(
          organizationId,
          periodStart,
          periodEnd,
          filters,
        );
      default:
        throw new BadRequestException({
          code: "REPORT_UNKNOWN_SECTION_TYPE",
          message: `Unknown section type: ${type}`,
        });
    }
  }
}
