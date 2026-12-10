import { Injectable } from "@nestjs/common";
import { EmailResult } from "../../../infrastructure/providers/IEmailProvider";
import {
  EmailTemplateType,
} from "./email-template.types";
import { EmailRendererService } from "./EmailRendererService";

/**
 * Auth feature-module transactional emails.
 * Delegates rendering + delivery to {@link EmailRendererService}.
 */
@Injectable()
export class AuthEmailService {
  constructor(private readonly core: EmailRendererService) {}

  /**
   * Send registration verification email
   */
  async sendVerificationEmail(
    to: string,
    firstName: string,
    lastName: string,
    verificationToken: string,
  ): Promise<EmailResult> {
    const verificationLink = `${this.core.appUrl}/verify-email?token=${verificationToken}`;

    return this.core.sendTemplateEmail(
      to,
      EmailTemplateType.REGISTRATION_VERIFICATION,
      {
        firstName,
        lastName,
        verificationLink,
        expirationHours: 24,
      },
    );
  }

  /**
   * Send welcome email after verification
   */
  async sendWelcomeEmail(
    to: string,
    firstName: string,
    lastName: string,
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmail(to, EmailTemplateType.WELCOME, {
      firstName,
      lastName,
      loginLink: `${this.core.appUrl}/login`,
    });
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(
    to: string,
    firstName: string,
    lastName: string,
    resetToken: string,
  ): Promise<EmailResult> {
    const resetLink = `${this.core.appUrl}/reset-password?token=${resetToken}`;

    return this.core.sendTemplateEmail(to, EmailTemplateType.PASSWORD_RESET, {
      firstName,
      lastName,
      resetLink,
      expirationMinutes: 60,
    });
  }

  /**
   * Send password changed notification
   */
  async sendPasswordChangedEmail(
    to: string,
    firstName: string,
    lastName: string,
    ipAddress: string,
    browserInfo?: string,
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmail(to, EmailTemplateType.PASSWORD_CHANGED, {
      firstName,
      lastName,
      changedAt: new Date().toISOString(),
      ipAddress,
      browserInfo,
    });
  }

  /**
   * Send email OTP code
   */
  async sendEmailOTP(
    to: string,
    firstName: string,
    lastName: string,
    otpCode: string,
  ): Promise<EmailResult> {
    return this.core.sendTemplateEmail(to, EmailTemplateType.EMAIL_OTP, {
      firstName,
      lastName,
      otpCode,
      expirationMinutes: 10,
    });
  }
}
