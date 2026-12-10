/**
 * Platform feature permission definitions.
 *
 * Covers: Alerts, Notifications, AI Assistant, LLM (BYOLLM AI-Agents).
 */

import type { PermissionDef } from "./core-iam";

export const platformPermissions: PermissionDef[] = [
  {
    name: "alert:read",
    description: "View alerts and alert rules",
    resource: "alert",
    action: "read",
  },
  {
    name: "alert:write",
    description: "Create and update alert rules",
    resource: "alert",
    action: "write",
  },
  {
    name: "alert:delete",
    description: "Delete alert rules",
    resource: "alert",
    action: "delete",
  },
  {
    name: "alert:manage",
    description: "Acknowledge and resolve alerts",
    resource: "alert",
    action: "manage",
  },
  {
    name: "notifications:read",
    description: "View notification channels and settings",
    resource: "notifications",
    action: "read",
  },
  {
    name: "notifications:create",
    description: "Create notification channels",
    resource: "notifications",
    action: "create",
  },
  {
    name: "notifications:update",
    description: "Update notification channels and settings",
    resource: "notifications",
    action: "update",
  },
  {
    name: "notifications:write",
    description: "Create and update notification channels",
    resource: "notifications",
    action: "write",
  },
  {
    name: "notifications:delete",
    description: "Delete notification channels",
    resource: "notifications",
    action: "delete",
  },
  {
    name: "notifications:send",
    description: "Send test notifications",
    resource: "notifications",
    action: "send",
  },
  {
    name: "ai-assistant:read",
    description: "Use the Ask TFO-Assistant chat",
    resource: "ai-assistant",
    action: "read",
  },
  {
    name: "ai-assistant:manage",
    description: "Manage the AI assistant",
    resource: "ai-assistant",
    action: "manage",
  },
  {
    name: "llm:read",
    description: "View LLM providers and agents",
    resource: "llm",
    action: "read",
  },
  {
    name: "llm:chat",
    description: "Chat with the configured LLM",
    resource: "llm",
    action: "chat",
  },
  {
    name: "llm:write",
    description: "Create and update LLM providers and agents",
    resource: "llm",
    action: "write",
  },
  {
    name: "llm:delete",
    description: "Delete LLM providers and agents",
    resource: "llm",
    action: "delete",
  },
  {
    name: "llm:insights",
    description: "Generate AI insights",
    resource: "llm",
    action: "insights",
  },
];
