/**
 * Prompt Builder Service
 * Builds context-aware prompts for LLM interactions
 */

import { Injectable } from "@nestjs/common";
import type { ContextType } from "../../domain/aggregates/Conversation";
import { SYSTEM_PROMPTS } from "../prompts";

export interface TelemetryContext {
  type: ContextType;
  timeRange: { from: Date; to: Date };
  summary: string;
  data: unknown;
}

@Injectable()
export class PromptBuilderService {
  private readonly systemPrompts: Record<ContextType, string> = SYSTEM_PROMPTS;

  /**
   * Build the system prompt for a given context type
   */
  buildSystemPrompt(contextType: ContextType, customPrompt?: string): string {
    const basePrompt =
      this.systemPrompts[contextType] || this.systemPrompts.dashboard;

    return `${basePrompt}

## IMPORTANT INSTRUCTIONS
- Always respond in a clear, professional manner. Use markdown formatting for better readability.
- The section "## Current Context" below contains LIVE DATA fetched directly from the TelemetryFlow monitoring platform database for this organization. Use it as your primary source of truth.
- If the context summary starts with "[SYSTEM]", it means the data source had an issue — report that exact situation to the user, do NOT ask them to provide data manually.
- If data exists in the context, base your analysis entirely on that real data. State specific numbers, service names, and timestamps from the data.
- If the context shows no data for the time range, tell the user clearly: "Your monitoring system has no [type] data recorded in this period [time range]."
- NEVER say you "don't have access to real-time data" — you always receive the latest data snapshot via the context below.

${customPrompt ? `\nAdditional instructions: ${customPrompt}` : ""}`;
  }

  /**
   * Build a context prompt from telemetry context
   */
  buildContextPrompt(context: TelemetryContext): string {
    const dataJson = JSON.stringify(context.data, null, 2);
    const truncatedData =
      dataJson.length > 10000
        ? dataJson.substring(0, 10000) + "\n..."
        : dataJson;

    return `
## Current Context

**Type:** ${context.type}
**Time Range:** ${context.timeRange.from.toISOString()} to ${context.timeRange.to.toISOString()}

### Summary
${context.summary}

### Detailed Data
\`\`\`json
${truncatedData}
\`\`\`
`;
  }

  /**
   * Build a combined prompt from MULTIPLE telemetry contexts.
   *
   * Each context is serialized into its own "## Current Context: <type>"
   * section, keeping the existing ~10KB per-context truncation so a single
   * noisy source cannot dominate the window. Used when the user tags several
   * side-menu features so ONE question fans out across multiple data sources.
   */
  buildMultiContextPrompt(contexts: TelemetryContext[]): string {
    if (contexts.length === 0) return "";
    if (contexts.length === 1) return this.buildContextPrompt(contexts[0]);

    const sections = contexts.map((context) => {
      const dataJson = JSON.stringify(context.data, null, 2);
      const truncatedData =
        dataJson.length > 10000
          ? dataJson.substring(0, 10000) + "\n..."
          : dataJson;

      return `## Current Context: ${context.type}

**Type:** ${context.type}
**Time Range:** ${context.timeRange.from.toISOString()} to ${context.timeRange.to.toISOString()}

### Summary
${context.summary}

### Detailed Data
\`\`\`json
${truncatedData}
\`\`\``;
    });

    return `
The user has tagged ${contexts.length} data sources for this question. Each section below is LIVE DATA from a different part of the TelemetryFlow platform. Correlate across ALL of them when forming your answer.

${sections.join("\n\n---\n\n")}
`;
  }

  /**
   * Build a prompt for specific insight types
   */
  buildInsightPrompt(
    insightType:
      | "chronology"
      | "prediction"
      | "recommendation"
      | "root-cause"
      | "pattern",
    context: TelemetryContext,
  ): string {
    const insightInstructions: Record<string, string> = {
      chronology: `Analyze the timeline of events and provide a chronological incident narrative.
Include:
1. Timeline of key events
2. Sequence of failures or changes
3. Cascade effects
4. Resolution steps taken (if any)`,

      prediction: `Based on current patterns, predict potential issues that may arise.
Include:
1. Likely future issues
2. Risk factors identified
3. Early warning indicators
4. Preventive recommendations`,

      recommendation: `Provide specific, actionable recommendations to improve system health.
Include:
1. Immediate actions needed
2. Short-term improvements
3. Long-term optimizations
4. Priority ranking`,

      "root-cause": `Perform root cause analysis and identify the primary source of issues.
Include:
1. Primary root cause
2. Contributing factors
3. Evidence supporting the analysis
4. Recommendations to prevent recurrence`,

      pattern: `Identify patterns in the data that indicate anomalies or recurring issues.
Include:
1. Detected patterns
2. Frequency and timing
3. Impact assessment
4. Correlation with other events`,
    };

    return `
${this.buildContextPrompt(context)}

## Task
${insightInstructions[insightType]}

Please provide a detailed analysis following this structure:
1. **Key Findings** - Most important discoveries
2. **Detailed Analysis** - In-depth examination
3. **Recommendations** - Specific actions to take
4. **Priority Actions** - What to do first
`;
  }

  /**
   * Get available context types
   */
  getAvailableContextTypes(): ContextType[] {
    return Object.keys(this.systemPrompts) as ContextType[];
  }
}
