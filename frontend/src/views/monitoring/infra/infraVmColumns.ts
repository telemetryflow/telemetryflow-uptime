// Shared column builder for the infra VM metric list tables (CPU/RAM/Storage/
// Network). The identity/status/role/provider/region/ip/type/action columns are
// identical across all four pages; each page injects its own metric-specific
// columns (usage / utilization / capacity) to splice in after REGION.
import { h } from "vue";
import type { DataTableColumns } from "naive-ui";
import { TfoIcon, TfoTableActions } from "@/platform";
import { TagBadge } from "@/components/common";
import type { InfraVirtualMachine } from "@/types/agent";
import { getCloudProviderInfo } from "@/utils/cloudProviderIcons";

// Column type widened with the optional `subtitle` TfoDataTable reads to
// auto-render the two-line (title + subtitle) header via TfoTableHeaderCell.
export type VMColumn = DataTableColumns<InfraVirtualMachine>[number] & {
  subtitle?: string;
};

const STATUS_TEXT: Record<string, string> = {
  running: "Ready",
  stopped: "Stopped",
  pending: "Pending",
  terminated: "Terminated",
  degraded: "Degraded",
};

export function nameColumn(): VMColumn {
  return {
    title: "NAME",
    subtitle: "Instance identity",
    key: "name",
    minWidth: 300,
    ellipsis: { tooltip: true },
    sorter: "default",
    defaultSortOrder: "ascend",
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } }, [
        h(
          "span",
          { style: { fontWeight: 600, fontSize: "0.8125rem" } },
          `${row.name} (${row.id.slice(0, 8)})`,
        ),
        h(
          "span",
          { style: { fontSize: "0.6875rem", color: "var(--n-text-color-3)", fontFamily: "monospace" } },
          `id: ${row.id}`,
        ),
      ]),
  };
}

export function identityColumns(): VMColumn[] {
  return [
    nameColumn(),
    {
      title: "STATUS",
      subtitle: "Health state",
      key: "status",
      width: 120,
      align: "center",
      sorter: "default",
      render: (row) =>
        h(TagBadge, { label: STATUS_TEXT[row.status] || row.status, bold: true, uppercase: true }),
    },
    {
      title: "ROLE",
      subtitle: "Node role",
      key: "role",
      width: 120,
      align: "center",
      sorter: "default",
      render: (row) => h(TagBadge, { label: row.k8s?.isK8sNode ? "worker" : "vm" }),
    },
    {
      title: "PROVIDER",
      subtitle: "Cloud vendor",
      key: "provider",
      width: 140,
      align: "center",
      sorter: "default",
      render: (row) => {
        const info = getCloudProviderInfo(row.provider);
        return h(
          "span",
          {
            style: {
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "4px 12px",
              borderRadius: "4px",
              fontSize: "0.75rem",
              fontWeight: "600",
              backgroundColor: info.color,
              color: "#ffffff",
              textTransform: "uppercase",
            },
          },
          [
            h(TfoIcon, { icon: info.icon, size: 16, color: "#ffffff" }),
            h("span", {}, row.provider.toUpperCase()),
          ],
        );
      },
    },
    {
      title: "REGION",
      subtitle: "Deployment zone",
      key: "region",
      width: 150,
      align: "center",
      sorter: "default",
      render: (row) => h(TagBadge, { label: row.region }),
    },
  ];
}

export function trailingColumns(): VMColumn[] {
  return [
    { title: "INTERNAL IP", subtitle: "Private address", key: "privateIp", width: 150, align: "center", sorter: "default" },
    {
      title: "INSTANCE TYPE",
      subtitle: "Machine size",
      key: "instanceType",
      width: 180,
      align: "center",
      ellipsis: { tooltip: true },
      sorter: "default",
      render: (row) => h(TagBadge, { label: row.instanceType }),
    },
  ];
}

export function actionColumn(onView: (row: InfraVirtualMachine) => void): VMColumn {
  return {
    title: "ACTION",
    key: "actions",
    width: 100,
    align: "center",
    fixed: "right" as const,
    render: (row) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: "View" }],
        onAction: () => onView(row),
      }),
  };
}

/**
 * Compose the full column set: identity → metric-specific → trailing → action.
 */
export function buildInfraColumns(
  metricColumns: VMColumn[],
  onView: (row: InfraVirtualMachine) => void,
): VMColumn[] {
  return [
    ...identityColumns(),
    ...metricColumns,
    ...trailingColumns(),
    actionColumn(onView),
  ];
}
