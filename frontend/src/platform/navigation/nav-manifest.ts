// =============================================================================
// Navigation Manifest — TelemetryFlow Uptime IA.
//   AI · Uptime · Alerts · Notifications · Platform (IAM, Tenancy, Audit, Setup, Account)
// =============================================================================

export type NavDomainId =
  | "uptime"
  | "alerts"
  | "ai"
  | "notifications"
  | "platform";

export interface NavChildItem {
  label: string;
  icon: string;
  to: string;
  colored?: boolean;
  badge?: string;
}

export interface NavChildDivider {
  divider: true;
}

export type NavChild = NavChildItem | NavChildDivider;

export interface NavProduct {
  id: string;
  label: string;
  icon: string;
  to: string;
  badge?: "new" | "beta";
  colored?: boolean;
  children?: NavChild[];
}

export interface NavDomain {
  id: NavDomainId;
  label: string;
  icon: string;
  products: NavProduct[];
}

export const NAV: NavDomain[] = [
  // ── 1. AI ──────────────────────────────────────────────────────────────────
  {
    id: "ai",
    label: "AI",
    icon: "carbon:machine-learning-model",
    products: [
      {
        id: "ask-tfo",
        label: "Ask TFO-Assistant",
        icon: "carbon:chat",
        to: "/ai/ai-assistant",
      },
      {
        id: "ai-agents",
        label: "AI Agents",
        icon: "carbon:bot",
        to: "/ai/ai-agents",
      },
    ],
  },

  // ── 2. Uptime ──────────────────────────────────────────────────────────────
  {
    id: "uptime",
    label: "Uptime",
    icon: "carbon:earth",
    products: [
      {
        id: "uptime",
        label: "Uptime",
        icon: "carbon:target",
        to: "/synthetic/uptime",
      },
      {
        id: "status-page",
        label: "Status Page",
        icon: "carbon:list",
        to: "/synthetic/status-page",
      },
    ],
  },

  // ── 3. Alerts (Uptime & Status Page sources) ───────────────────────────────
  {
    id: "alerts",
    label: "Alerts",
    icon: "carbon:event-incidents",
    products: [
      {
        id: "alerts",
        label: "Alerts",
        icon: "carbon:alarm-add",
        to: "/operations/alerts",
        children: [
          { label: "Alert", icon: "carbon:alarm-add", to: "/operations/alerts" },
          { label: "Alert Rules", icon: "carbon:rule", to: "/operations/alerts/rules" },
          {
            label: "Rule Templates",
            icon: "carbon:template",
            to: "/operations/alerts/rule-templates",
          },
        ],
      },
    ],
  },

  // ── 4. Notifications ───────────────────────────────────────────────────────
  {
    id: "notifications",
    label: "Notifications",
    icon: "carbon:notification",
    products: [
      {
        id: "notification",
        label: "Notification",
        icon: "carbon:notification",
        to: "/platform/settings/notification-channels",
        children: [
          {
            label: "Channels",
            icon: "carbon:plug",
            to: "/platform/settings/notification-channels",
          },
          {
            label: "Deliveries",
            icon: "carbon:send-alt",
            to: "/platform/settings/notification-deliveries",
          },
          {
            label: "Templates",
            icon: "carbon:template",
            to: "/platform/settings/notification-templates",
          },
          {
            label: "Notification Settings",
            icon: "carbon:settings",
            to: "/platform/settings/notifications",
          },
        ],
      },
    ],
  },

  // ── 5. Platform ─────────────────────────────────────────────────────────────
  {
    id: "platform",
    label: "Platform",
    icon: "carbon:settings",
    products: [
      {
        id: "iam",
        label: "IAM",
        icon: "carbon:user-profile",
        to: "/platform/iam/overview",
        children: [
          {
            label: "IAM Overview",
            icon: "carbon:user-profile",
            to: "/platform/iam/overview",
          },
          { divider: true },
          {
            label: "Users",
            icon: "carbon:user-profile",
            to: "/platform/iam/users",
          },
          {
            label: "Roles",
            icon: "carbon:user-role",
            to: "/platform/iam/roles",
          },
          {
            label: "Permissions",
            icon: "carbon:checkmark",
            to: "/platform/iam/permissions",
          },
          { label: "Matrix", icon: "carbon:grid", to: "/platform/iam/matrix" },
          {
            label: "Assignments",
            icon: "carbon:user",
            to: "/platform/iam/assignments",
          },
        ],
      },
      {
        id: "tenancy",
        label: "Tenancy",
        icon: "carbon:enterprise",
        to: "/platform/tenancy",
        children: [
          {
            label: "Region",
            icon: "carbon:earth",
            to: "/platform/tenancy/regions",
          },
          {
            label: "Organization",
            icon: "carbon:enterprise",
            to: "/platform/tenancy/organizations",
          },
          {
            label: "Workspace",
            icon: "carbon:cloud-services",
            to: "/platform/tenancy/workspaces",
          },
          {
            label: "Tenant",
            icon: "carbon:cloud-services",
            to: "/platform/tenancy/tenants",
          },
        ],
      },
      {
        id: "audit",
        label: "Audit Logs",
        icon: "carbon:document-attachment",
        to: "/platform/audit-logs",
      },
      {
        id: "settings",
        label: "Settings",
        icon: "carbon:settings-adjust",
        to: "/platform/settings",
        children: [
          { label: "Setup", icon: "carbon:settings", to: "/platform/settings" },
        ],
      },
      {
        id: "account",
        label: "Account",
        icon: "carbon:user-avatar",
        to: "/platform/account/profile",
        children: [
          {
            label: "My Profile",
            icon: "carbon:user-avatar",
            to: "/platform/account/profile",
          },
          {
            label: "Security",
            icon: "carbon:locked",
            to: "/platform/account/security",
          },
          {
            label: "Sessions",
            icon: "carbon:time",
            to: "/platform/account/sessions",
          },
          {
            label: "Notification",
            icon: "carbon:alarm-add",
            to: "/platform/account/notifications",
          },
          {
            label: "Preferences",
            icon: "carbon:settings-adjust",
            to: "/platform/account/preferences",
          },
        ],
      },
    ],
  },
];

// Flat nav: every product flattened with its domain reference
export const FLAT_NAV = NAV.flatMap((d) =>
  d.products.map((p) => ({ ...p, domain: d.id, domainLabel: d.label })),
);

// Map every child route → its parent product (for breadcrumbs)
export const CHILD_TO_PARENT = new Map<
  string,
  { product: string; domain: string }
>();
for (const domain of NAV) {
  for (const product of domain.products) {
    CHILD_TO_PARENT.set(product.id, {
      product: product.label,
      domain: domain.label,
    });
    if (product.children) {
      for (const child of product.children) {
        if ("label" in child) {
          CHILD_TO_PARENT.set(child.label, {
            product: product.label,
            domain: domain.label,
          });
        }
      }
    }
  }
}
