import { h, computed, type ComputedRef } from "vue";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { TagBadge } from "@/components/common";
import type { AgentInfo } from "@/types/agent";
import { formatTimestamp, formatBytes } from "@/utils/format";
import { getOSInfo } from "@/utils";

// Column type widened with the optional `subtitle` field TfoDataTable reads
// to auto-render the two-line (title + subtitle) header via TfoTableHeaderCell.
export type AgentColumn = DataTableColumns<AgentInfo>[number] & {
  subtitle?: string;
};

/**
 * Agent monitoring datatable columns (datatableId: AGT30001).
 *
 * Extracted from the page orchestrator so `index.vue` stays a thin view.
 * @param t     the i18n translate function (single-key form)
 * @param onView invoked when the row's view action fires
 */
export function useAgentColumns(
  t: (key: string) => string,
  onView: (agent: AgentInfo) => void,
): ComputedRef<AgentColumn[]> {
  return computed<AgentColumn[]>(() => [
    {
      title: t("monitoring.agent.colName"),
      subtitle: t("monitoring.agent.colNameSub"),
      key: "name",
      minWidth: 300,
      sorter: "default",
      defaultSortOrder: "ascend",
      render: (row) =>
        h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "2px" } },
          [
            h(
              "span",
              { style: { fontWeight: 600, fontSize: "0.8125rem" } },
              `${row.systemInfo.hostname} (${row.id.slice(0, 8)})`,
            ),
            h(
              "span",
              {
                style: {
                  fontSize: "0.6875rem",
                  color: "var(--n-text-color-3)",
                  fontFamily: "monospace",
                },
              },
              `id: ${row.id}`,
            ),
          ],
        ),
    },
    {
      title: t("monitoring.agent.colStatus"),
      subtitle: t("monitoring.agent.colStatusSub"),
      key: "status",
      width: 120,
      align: "center",
      sorter: (a, b) => a.status.localeCompare(b.status),
      render: (row) => {
        const statusConfig: Record<string, { bg: string; color: string }> = {
          online: { bg: "#22c55e", color: "#ffffff" }, // Green
          warning: { bg: "#f59e0b", color: "#ffffff" }, // Orange
          offline: { bg: "#ef4444", color: "#ffffff" }, // Red
        };
        const config = statusConfig[row.status] || {
          bg: "#666666",
          color: "#ffffff",
        };
        return h(
          "span",
          {
            style: {
              display: "inline-flex",
              alignItems: "center",
              padding: "4px 12px",
              borderRadius: "4px",
              fontSize: "0.75rem",
              fontWeight: "600",
              backgroundColor: config.bg,
              color: config.color,
              textTransform: "uppercase",
            },
          },
          row.status,
        );
      },
    },
    {
      title: t("monitoring.agent.colCpu"),
      subtitle: t("monitoring.agent.colCpuSub"),
      key: "cpu",
      width: 110,
      align: "center",
      sorter: (a, b) =>
        (a.metrics?.cpu?.cores ?? 0) - (b.metrics?.cpu?.cores ?? 0),
      render: (row) => {
        const cores = row.metrics?.cpu?.cores;
        return cores ? `${cores} cores` : "--";
      },
    },
    {
      title: t("monitoring.agent.colCpuUsage"),
      subtitle: t("monitoring.agent.colCpuUsageSub"),
      key: "cpu.usage",
      width: 120,
      align: "center",
      sorter: (a, b) =>
        (a.metrics?.cpu?.usage ?? 0) - (b.metrics?.cpu?.usage ?? 0),
      render: (row) => {
        const usage = row.metrics?.cpu?.usage;
        if (usage == null) return "--";
        return h(
          TfoBadge,
          {
            variant: usage > 80 ? "error" : usage > 60 ? "warning" : "success",
          },
          {
            default: () => `${usage.toFixed(1)}%`,
          },
        );
      },
    },
    {
      title: t("monitoring.agent.colMemory"),
      subtitle: t("monitoring.agent.colMemorySub"),
      key: "memory",
      width: 110,
      sorter: (a, b) =>
        (a.metrics?.memory?.total ?? 0) - (b.metrics?.memory?.total ?? 0),
      render: (row) => {
        const total = row.metrics?.memory?.total;
        return total ? formatBytes(total) : "--";
      },
    },
    {
      title: t("monitoring.agent.colMemoryUsage"),
      subtitle: t("monitoring.agent.colMemoryUsageSub"),
      key: "memory.usage",
      width: 140,
      align: "center",
      sorter: (a, b) =>
        (a.metrics?.memory?.usedPercent ?? 0) -
        (b.metrics?.memory?.usedPercent ?? 0),
      render: (row) => {
        const usage = row.metrics?.memory?.usedPercent;
        if (usage == null) return "--";
        return h(
          TfoBadge,
          {
            variant: usage > 80 ? "error" : usage > 60 ? "warning" : "success",
          },
          {
            default: () => `${usage.toFixed(1)}%`,
          },
        );
      },
    },
    {
      title: t("monitoring.agent.colOs"),
      subtitle: t("monitoring.agent.colOsSub"),
      key: "os",
      width: 150,
      align: "center",
      sorter: (a, b) => {
        const osA = getOSInfo(a.systemInfo.platform).label;
        const osB = getOSInfo(b.systemInfo.platform).label;
        return osA.localeCompare(osB);
      },
      render: (row) => {
        const osInfo = getOSInfo(row.systemInfo.platform);
        return h(
          "div",
          {
            style: {
              display: "flex",
              gap: "6px",
              alignItems: "center",
              justifyContent: "center",
            },
          },
          [
            h(TfoIcon, {
              icon: osInfo.icon,
              size: 18,
              color: osInfo.color,
            }),
            h(
              "span",
              { style: { fontSize: "13px", fontWeight: 500 } },
              osInfo.label,
            ),
          ],
        );
      },
    },
    {
      title: t("monitoring.agent.colTags"),
      subtitle: t("monitoring.agent.colTagsSub"),
      key: "tags",
      minWidth: 280,
      align: "center",
      sorter: (a, b) => a.status.localeCompare(b.status),
      render: (row) => {
        const osInfo = getOSInfo(row.systemInfo.platform);
        const statusConfig: Record<string, { bg: string; color: string }> = {
          online: { bg: "#22c55e", color: "#ffffff" }, // Green
          warning: { bg: "#f59e0b", color: "#ffffff" }, // Orange
          offline: { bg: "#ef4444", color: "#ffffff" }, // Red
        };
        const statusBadge = statusConfig[row.status] || {
          bg: "#666666",
          color: "#ffffff",
        };

        return h(
          "div",
          { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
          [
            // Status badge with explicit colors
            h(
              "span",
              {
                style: {
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "4px 12px",
                  borderRadius: "4px",
                  fontSize: "0.75rem",
                  fontWeight: "600",
                  backgroundColor: statusBadge.bg,
                  color: statusBadge.color,
                  textTransform: "uppercase",
                },
              },
              row.status,
            ),
            // OS tag with OS-specific color
            h(
              "span",
              {
                style: {
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 12px",
                  borderRadius: "4px",
                  fontSize: "0.75rem",
                  fontWeight: "500",
                  backgroundColor: osInfo.color,
                  color: "#FFFFFF",
                  border: `1px solid ${osInfo.color}`,
                },
              },
              [
                h(TfoIcon, {
                  icon: osInfo.icon,
                  size: 14,
                  color: "#FFFFFF",
                }),
                h("span", {}, osInfo.label),
              ],
            ),
            h(TagBadge, { label: `v${row.version}` }),
            h(TagBadge, { label: `${row.metrics.cpu.cores} cores` }),
          ],
        );
      },
    },
    {
      title: t("monitoring.agent.colUpdated"),
      subtitle: t("monitoring.agent.colUpdatedSub"),
      key: "updated",
      width: 200,
      align: "center",
      sorter: (a, b) => a.lastSeen - b.lastSeen,
      render: (row) =>
        h(
          "div",
          { style: { fontSize: "13px" } },
          formatTimestamp(row.lastSeen),
        ),
    },
    {
      title: t("monitoring.agent.colAction"),
      subtitle: t("monitoring.agent.colActionSub"),
      key: "actions",
      width: 100,
      align: "center",
      fixed: "right" as const,
      render: (row) =>
        h(TfoTableActions, {
          actions: [
            {
              key: "view",
              icon: "carbon:magnify",
              label: t("monitoring.agent.actionView"),
            },
          ],
          onAction: (key: string) => {
            switch (key) {
              case "view":
                onView(row);
                break;
            }
          },
        }),
    },
  ]);
}
