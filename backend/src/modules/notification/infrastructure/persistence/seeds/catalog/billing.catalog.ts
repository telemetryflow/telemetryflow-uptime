import type { CatalogEntry } from "./types";

/** Billing feature-module email templates. */
export const BILLING_TEMPLATES: CatalogEntry[] = [
  {
    key: "subscription-activated", name: "Subscription Activated", category: "billing", channel: "email",
    subject: "Your {{appName}} subscription is active",
    variables: ["firstName", "lastName", "planName", "billingPeriod", "amount", "nextBillingDate", "featuresIncluded", "dashboardLink"],
    enabled: true, isDefault: false, timesSent: 203, lastSentHoursAgo: 30,
  },
  {
    key: "subscription-expiring", name: "Subscription Expiring", category: "billing", channel: "email",
    subject: "Your {{appName}} subscription is expiring soon",
    variables: ["firstName", "lastName", "planName", "expirationDate", "daysRemaining", "renewLink"],
    enabled: true, isDefault: false, timesSent: 167, lastSentHoursAgo: 48,
  },
  {
    key: "subscription-expired", name: "Subscription Expired", category: "billing", channel: "email",
    subject: "Your {{appName}} subscription has expired",
    variables: ["firstName", "lastName", "planName", "expiredDate", "reactivateLink"],
    enabled: true, isDefault: false, timesSent: 88, lastSentHoursAgo: 72,
  },
  {
    key: "payment-receipt", name: "Payment Receipt", category: "billing", channel: "email",
    subject: "Your {{appName}} payment receipt",
    variables: ["firstName", "lastName", "planName", "invoiceNumber", "amount", "paymentMethod", "billingPeriod", "paidAt", "nextBillingDate", "invoiceLink"],
    enabled: true, isDefault: false, timesSent: 421, lastSentHoursAgo: 22,
  },
  {
    key: "payment-failed", name: "Payment Failed", category: "billing", channel: "email",
    subject: "Payment failed — action required for your {{appName}} account",
    variables: ["firstName", "lastName", "planName", "amount", "paymentMethod", "failureReason", "retryDate", "updatePaymentLink"],
    enabled: true, isDefault: false, timesSent: 73, lastSentHoursAgo: 44,
  },
  {
    key: "trial-ending", name: "Trial Ending", category: "billing", channel: "email",
    subject: "Your {{appName}} trial is ending soon",
    variables: ["firstName", "lastName", "planName", "trialEndsAt", "daysRemaining", "featuresAtRisk", "upgradeLink"],
    enabled: true, isDefault: false, timesSent: 256, lastSentHoursAgo: 16,
  },
];
