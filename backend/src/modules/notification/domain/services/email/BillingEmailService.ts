import { Injectable } from "@nestjs/common";
import { EmailResult } from "../../../infrastructure/providers/IEmailProvider";
import {
  EmailTemplateType,
} from "./email-template.types";
import { EmailRendererService } from "./EmailRendererService";

/**
 * Billing feature-module transactional emails.
 * Delegates rendering + delivery to {@link EmailRendererService}.
 */
@Injectable()
export class BillingEmailService {
  constructor(private readonly core: EmailRendererService) {}

  /**
   * Send subscription activated email
   */
  async sendSubscriptionActivatedEmail(
    to: string,
    firstName: string,
    lastName: string,
    subscription: {
      planName: string;
      billingPeriod: string;
      amount: string;
      nextBillingDate: string;
      featuresIncluded: string;
    },
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmailWithSubject(
      to,
      `Your ${this.core.appName} subscription is active — ${subscription.planName}`,
      EmailTemplateType.SUBSCRIPTION_ACTIVATED,
      {
        firstName,
        lastName,
        ...subscription,
        dashboardLink: `${this.core.appUrl}/dashboard`,
      },
    );
  }

  /**
   * Send subscription expiring soon email
   */
  async sendSubscriptionExpiringEmail(
    to: string,
    firstName: string,
    lastName: string,
    subscription: {
      planName: string;
      expirationDate: string;
      daysRemaining: number;
    },
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmailWithSubject(
      to,
      `[${this.core.appName}] Your ${subscription.planName} plan expires in ${subscription.daysRemaining} days`,
      EmailTemplateType.SUBSCRIPTION_EXPIRING,
      {
        firstName,
        lastName,
        planName: subscription.planName,
        expirationDate: subscription.expirationDate,
        daysRemaining: subscription.daysRemaining.toString(),
        renewLink: `${this.core.appUrl}/settings/subscription`,
      },
    );
  }

  /**
   * Send subscription expired email
   */
  async sendSubscriptionExpiredEmail(
    to: string,
    firstName: string,
    lastName: string,
    subscription: {
      planName: string;
      expiredDate: string;
    },
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmailWithSubject(
      to,
      `Your ${this.core.appName} ${subscription.planName} plan has expired`,
      EmailTemplateType.SUBSCRIPTION_EXPIRED,
      {
        firstName,
        lastName,
        planName: subscription.planName,
        expiredDate: subscription.expiredDate,
        reactivateLink: `${this.core.appUrl}/settings/subscription`,
      },
    );
  }
}
