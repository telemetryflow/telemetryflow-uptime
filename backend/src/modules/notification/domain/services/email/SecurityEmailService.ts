import { Injectable } from "@nestjs/common";
import { EmailResult } from "../../../infrastructure/providers/IEmailProvider";
import {
  EmailTemplateType,
} from "./email-template.types";
import { EmailRendererService } from "./EmailRendererService";

/**
 * Security feature-module transactional emails.
 * Delegates rendering + delivery to {@link EmailRendererService}.
 */
@Injectable()
export class SecurityEmailService {
  constructor(private readonly core: EmailRendererService) {}

  /**
   * Send new login location alert
   */
  async sendNewLoginLocationEmail(
    to: string,
    firstName: string,
    lastName: string,
    deviceInfo: string,
    location: string,
    ipAddress: string,
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmail(to, EmailTemplateType.NEW_LOGIN_LOCATION, {
      firstName,
      lastName,
      deviceInfo,
      location,
      time: new Date().toISOString(),
      ipAddress,
    });
  }

  /**
   * Send security alert email
   */
  async sendSecurityAlertEmail(
    to: string,
    firstName: string,
    lastName: string,
    reason: string,
    actionRequired: string,
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmail(to, EmailTemplateType.SECURITY_ALERT, {
      firstName,
      lastName,
      reason,
      actionRequired,
      supportLink: `${this.core.appUrl}/support`,
    });
  }
}
