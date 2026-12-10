import { Injectable, Logger, Optional } from "@nestjs/common";
import type { RemediationPlan } from "../../domain/aggregates/RemediationPlan";

/**
 * PlanNotification Service
 * Wraps notification delivery for remediation plan lifecycle events.
 * Uses a loose interface so this module does not hard-depend on NotificationModule.
 */
export interface IEmailService {
  send(to: string, subject: string, body: string): Promise<void>;
}

export const PLAN_EMAIL_SERVICE = "PLAN_EMAIL_SERVICE";

@Injectable()
export class PlanNotificationService {
  private readonly logger = new Logger(PlanNotificationService.name);

  constructor(
    @Optional()
    private readonly emailService?: IEmailService,
  ) {}

  async notifyProposed(plan: RemediationPlan): Promise<void> {
    if (!plan.notifyOnCreate) return;
    await this.send(
      plan,
      `[TelemetryFlow] New Remediation Plan Ready for Review: ${plan.title}`,
      `A new ${plan.riskLevel}-risk remediation plan has been generated.\n\n` +
        `Title: ${plan.title}\nTrigger: ${plan.triggerType}\nRisk: ${plan.riskLevel}\n\n` +
        `Review and approve or reject the plan in TelemetryFlow.`,
    );
  }

  async notifyApproved(plan: RemediationPlan): Promise<void> {
    await this.send(
      plan,
      `[TelemetryFlow] Remediation Plan Approved: ${plan.title}`,
      `The remediation plan has been approved and is ready for execution.\n\nTitle: ${plan.title}`,
    );
  }

  async notifyRejected(plan: RemediationPlan, comment?: string): Promise<void> {
    await this.send(
      plan,
      `[TelemetryFlow] Remediation Plan Rejected: ${plan.title}`,
      `The remediation plan was rejected.\n\nTitle: ${plan.title}\nComment: ${comment ?? "None"}`,
    );
  }

  async notifyCompleted(plan: RemediationPlan, actionCount: number, elapsedMs?: number): Promise<void> {
    await this.send(
      plan,
      `[TelemetryFlow] Remediation Completed: ${plan.title}`,
      `Remediation completed successfully.\n\nTitle: ${plan.title}\nActions: ${actionCount}` +
        (elapsedMs ? `\nElapsed: ${Math.round(elapsedMs / 1000)}s` : ""),
    );
  }

  async notifyFailed(plan: RemediationPlan, reason: string): Promise<void> {
    await this.send(
      plan,
      `[TelemetryFlow] CRITICAL — Remediation Failed: ${plan.title}`,
      `A remediation plan has failed.\n\nTitle: ${plan.title}\nReason: ${reason}`,
    );
  }

  private async send(plan: RemediationPlan, subject: string, body: string): Promise<void> {
    if (!this.emailService) {
      this.logger.debug(`[dry-run] ${subject}`);
      return;
    }
    try {
      // Notification recipient: org-level default (real impl would look up org contact)
      const recipient = `org-${plan.organizationId}@telemetryflow.internal`;
      await this.emailService.send(recipient, subject, body);
    } catch (err) {
      this.logger.warn(
        `Failed to send plan notification: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
