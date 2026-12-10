import { Injectable } from "@nestjs/common";
import { AiSummaryContext, IAiSummaryPort } from "./IAiSummaryPort";

/**
 * StubAiSummaryAdapter — a deterministic, offline AI summary (spec §14.4).
 *
 * Derives a plausible root-cause summary from the structured RCA prompt WITHOUT
 * any external call, so Error Tracking works end-to-end without a configured
 * LLM. This is also the guaranteed fallback that LlmAiSummaryAdapter delegates
 * to when no BYO-LLM provider is configured or the provider call fails.
 */
@Injectable()
export class StubAiSummaryAdapter implements IAiSummaryPort {
  async complete(prompt: string, _context?: AiSummaryContext): Promise<string> {
    void _context;
    const field = (label: string): string => {
      const m = prompt.match(new RegExp(`- ${label}:\\s*(.+)`));
      return m ? m[1].trim() : "(none)";
    };
    // First in-app frame line: "  - fn (module · file:line)".
    const frameMatch = prompt.match(/## In-app stack\n\s*-\s*(.+)/);
    const topFrame = frameMatch ? frameMatch[1].trim() : "(none)";
    const suspectMatch = prompt.match(/## Suspect commits\n\s*-\s*(.+)/);
    const suspect = suspectMatch ? suspectMatch[1].trim() : null;

    const exception = field("Exception");
    const culprit = field("Culprit");

    const lines = [
      `Likely root cause: ${exception} originating at ${topFrame}` +
        (culprit && culprit !== "(none)" ? ` (culprit ${culprit}).` : "."),
      suspect
        ? `A recent change may be responsible: ${suspect}.`
        : `No suspect commit was correlated; check recent deploys around the first-seen time.`,
      `Next step: reproduce with the linked trace, then add a null/bounds guard at the top in-app frame.`,
      ``,
      `(Draft summary generated offline by the stub assistant — enable a TFO-Assistant provider for full analysis.)`,
    ];
    return lines.join("\n");
  }
}
