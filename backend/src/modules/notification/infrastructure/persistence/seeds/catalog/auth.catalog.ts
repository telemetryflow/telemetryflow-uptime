import type { CatalogEntry } from "./types";

/** Auth feature-module email templates. */
export const AUTH_TEMPLATES: CatalogEntry[] = [
  {
    key: "registration-verification", name: "Registration Verification", category: "auth", channel: "email",
    subject: "Verify your {{appName}} account",
    variables: ["firstName", "lastName", "verificationLink", "expirationHours"],
    enabled: true, isDefault: true, timesSent: 1560, lastSentHoursAgo: 3,
  },
  {
    key: "welcome", name: "Welcome", category: "auth", channel: "email",
    subject: "Welcome to {{appName}}!",
    variables: ["firstName", "lastName", "loginLink"],
    enabled: true, isDefault: true, timesSent: 1488, lastSentHoursAgo: 6,
  },
  {
    key: "password-reset", name: "Password Reset", category: "auth", channel: "email",
    subject: "Reset your {{appName}} password",
    variables: ["firstName", "lastName", "resetLink", "expirationMinutes"],
    enabled: true, isDefault: true, timesSent: 1197, lastSentHoursAgo: 5,
  },
  {
    key: "password-changed", name: "Password Changed", category: "auth", channel: "email",
    subject: "Your {{appName}} password has been changed",
    variables: ["firstName", "lastName", "changedAt", "ipAddress", "supportLink"],
    enabled: true, isDefault: false, timesSent: 701, lastSentHoursAgo: 9,
  },
  {
    key: "email-otp", name: "Email OTP", category: "auth", channel: "email",
    subject: "Your {{appName}} verification code",
    variables: ["firstName", "lastName", "otpCode", "expirationMinutes", "purpose"],
    enabled: true, isDefault: false, timesSent: 2890, lastSentHoursAgo: 1,
  },
  {
    key: "mfa-confirmation", name: "MFA Confirmation", category: "auth", channel: "email",
    subject: "Two-factor authentication updated — {{appName}}",
    variables: ["firstName", "lastName", "enabledLabel", "methodLabel", "timestamp", "ipAddress", "secureAccountLink"],
    enabled: true, isDefault: false, timesSent: 174, lastSentHoursAgo: 40,
  },
  {
    key: "password-reminder", name: "Password Reminder", category: "auth", channel: "email",
    subject: "Password reminder — {{appName}}",
    variables: ["firstName", "lastName", "reminder", "expiresInDays", "resetLink"],
    enabled: false, isDefault: false, timesSent: 41, lastSentHoursAgo: null,
  },
  {
    key: "user-invitation", name: "User Invitation", category: "auth", channel: "email",
    subject: "You've been invited to {{appName}}",
    variables: ["inviterName", "organizationName", "roleName", "inviteeEmail", "invitationLink", "expiresInDays"],
    enabled: true, isDefault: false, timesSent: 489, lastSentHoursAgo: 4,
  },
];
