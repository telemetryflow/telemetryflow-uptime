import { Injectable, Logger, Optional } from "@nestjs/common";
import { ActionType } from "../../domain/value-objects/ActionType";
import { RiskLevel } from "../../domain/value-objects/RiskLevel";

export interface InsightGeneratorService {
  generateRootCauseAnalysis(context: Record<string, unknown>): Promise<string>;
}

export const INSIGHT_GENERATOR_SERVICE = "INSIGHT_GENERATOR_SERVICE";

export interface RemediationLLMOutput {
  title: string;
  description: string;
  root_cause_hypothesis: string;
  risk_level: "low" | "medium" | "high";
  actions: Array<{
    action_type: string;
    title: string;
    description: string;
    parameters?: Record<string, unknown>;
  }>;
  llm_provider_id?: string;
  llm_model?: string;
  llm_tokens_used?: number;
  llm_latency_ms?: number;
}

const REMEDIATION_JSON_SCHEMA = {
  type: "object",
  required: ["title", "description", "root_cause_hypothesis", "risk_level", "actions"],
  properties: {
    title: { type: "string", maxLength: 500 },
    description: { type: "string" },
    root_cause_hypothesis: { type: "string" },
    risk_level: { type: "string", enum: ["low", "medium", "high"] },
    actions: {
      type: "array",
      items: {
        type: "object",
        required: ["action_type", "title", "description"],
        properties: {
          action_type: {
            type: "string",
            enum: Object.values(ActionType),
          },
          title: { type: "string", maxLength: 500 },
          description: { type: "string" },
          parameters: { type: "object" },
        },
      },
    },
  },
};

const PHASE1_ALLOWED_ACTION_TYPES = [ActionType.MANUAL, ActionType.INVESTIGATE];

@Injectable()
export class LLMRemediationService {
  private readonly logger = new Logger(LLMRemediationService.name);

  constructor(
    @Optional()
    private readonly insightGenerator?: InsightGeneratorService,
  ) {}

  async generateRemediation(
    triggerContext: Record<string, unknown>,
    organizationContext?: Record<string, unknown>,
  ): Promise<RemediationLLMOutput> {
    if (!this.insightGenerator) {
      return this.buildFallbackPlan(triggerContext);
    }

    const startTime = Date.now();
    try {
      const context = {
        contextType: "corrective-maintenance",
        schema: REMEDIATION_JSON_SCHEMA,
        triggerContext,
        organizationContext,
        instruction:
          "Respond ONLY with a valid JSON object matching the provided schema. " +
          "Phase 1: only use 'manual' or 'investigate' action types.",
      };

      const raw = await this.insightGenerator.generateRootCauseAnalysis(context);
      const latencyMs = Date.now() - startTime;
      const parsed = this.parseAndValidate(raw);

      if (parsed) {
        // Phase 1: restrict to manual/investigate
        parsed.actions = parsed.actions.filter((a) =>
          PHASE1_ALLOWED_ACTION_TYPES.includes(a.action_type as ActionType),
        );
        if (parsed.actions.length === 0) {
          parsed.actions.push({
            action_type: ActionType.INVESTIGATE,
            title: "Investigate the detected issue",
            description: "Review metrics, logs, and traces to identify root cause.",
          });
        }
        parsed.llm_latency_ms = latencyMs;
        return parsed;
      }

      this.logger.warn("LLM response failed validation, using fallback plan");
      return this.buildFallbackPlan(triggerContext);
    } catch (error) {
      this.logger.warn(
        `LLM remediation failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return this.buildFallbackPlan(triggerContext);
    }
  }

  private parseAndValidate(raw: string): RemediationLLMOutput | null {
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as RemediationLLMOutput;
      if (
        !parsed.title ||
        !parsed.description ||
        !parsed.root_cause_hypothesis ||
        !parsed.risk_level ||
        !Array.isArray(parsed.actions) ||
        parsed.actions.length === 0
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  private buildFallbackPlan(triggerContext: Record<string, unknown>): RemediationLLMOutput {
    const metricName = triggerContext["metricName"] ?? "unknown metric";
    const severity = triggerContext["severity"] ?? "unknown";
    return {
      title: `Manual Investigation Required: ${metricName}`,
      description: `An automated remediation plan could not be generated. Manual investigation is required for the detected issue on ${metricName}.`,
      root_cause_hypothesis: `Unknown — investigation needed. Trigger context: severity=${severity}, metric=${metricName}.`,
      risk_level: RiskLevel.MEDIUM,
      actions: [
        {
          action_type: ActionType.INVESTIGATE,
          title: "Investigate the detected issue",
          description: `Review recent metrics, logs, and traces for ${metricName}. Check for recent deployments or configuration changes.`,
        },
        {
          action_type: ActionType.MANUAL,
          title: "Escalate if needed",
          description: "If investigation does not resolve the issue, escalate to the on-call engineer.",
        },
      ],
    };
  }
}
