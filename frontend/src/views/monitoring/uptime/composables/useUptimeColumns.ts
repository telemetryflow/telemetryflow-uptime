/**
 * useUptimeColumns — DataTable column definitions for the Uptime tree table.
 *
 * Encapsulates the render-function column builders (Name / Status / Type / SSL /
 * Status Page / Uptime 24h / Response / Last Check / Action). These are large
 * `h()` trees that depend on monitors state and action handlers, so isolating
 * them keeps `useUptimeMonitors` lean.
 *
 * Action handlers and SSL/status-page maps are passed in to avoid coupling to
 * other composables.
 */

import { computed, h, type ComputedRef, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NDropdown,
  NTag,
  NTooltip,
  NText,
  useDialog,
  type DataTableColumns,
} from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { timeCell } from "@/platform";
import type { StatusPage } from "@/types/statuspage";
import {
  MONITOR_STATUS,
  MONITOR_TYPES,
  UPTIME_COLORS,
  type Monitor,
} from "@/types/uptime";
import type { MonitorTreeNode } from "./useUptimeMonitors";

export interface UptimeColumnActions {
  select: (monitor: Monitor) => void;
  edit: (monitor: Monitor) => void;
  pause: (monitor: Monitor) => Promise<void>;
  resume: (monitor: Monitor) => Promise<void>;
  delete: (monitor: Monitor) => Promise<void>;
}

export interface UseUptimeColumnsOptions {
  sslDaysMap: Ref<Map<string, number>>;
  monitorStatusPageMap: ComputedRef<Map<string, StatusPage[]>>;
  actions: UptimeColumnActions;
}

/** Column type widened to allow the two-line header `subtitle` that
 *  TfoDataTable auto-renders via TfoTableHeaderCell. */
export type UptimeColumn = DataTableColumns<MonitorTreeNode>[number] & {
  subtitle?: string;
};

export interface UseUptimeColumnsReturn {
  columns: ComputedRef<UptimeColumn[]>;
  getUptimePercentColor: (pct: number) => string;
}

// Helper: uptime percentage color (Green/Orange/Red)
const getUptimePercentColor = (pct: number) => {
  if (pct >= 99) return UPTIME_COLORS.up;       // Green
  if (pct >= 90) return UPTIME_COLORS.issues;    // Orange
  return UPTIME_COLORS.down;                     // Red
};

export function useUptimeColumns(options: UseUptimeColumnsOptions): UseUptimeColumnsReturn {
  const { sslDaysMap, monitorStatusPageMap, actions } = options;
  const { t } = useI18n();

  // useDialog must be called inside setup; this composable is only ever
  // invoked from a component setup function so that constraint holds.
  const dialog = useDialog();

  const columns = computed<UptimeColumn[]>(() => [
    {
      title: t("monitoring.uptime.table.name"),
      subtitle: t("monitoring.uptime.table.nameSub"),
      key: "name",
      minWidth: 320,
      sorter: "default",
      defaultSortOrder: 'ascend',
      render(row) {
        const isParent = row.level === "domain" || row.level === "subdomain" || row.level === "environment";

        // Parent level - folder icon with name and count
        if (isParent) {
          const upCount = row.children?.filter(c => c.status === "up").length || 0;
          const totalCount = row.children?.length || 0;

          // For environment level, use the defined color; otherwise use status-based color
          const folderColor = row.level === "environment" && row.color
            ? row.color
            : (row.status === "up" ? UPTIME_COLORS.up : row.status === "down" ? UPTIME_COLORS.down : UPTIME_COLORS.issues);

          const folderIcon = row.level === "environment" && row.icon
            ? row.icon
            : "carbon:folder";

          // Single inline-flex container: Folder/Icon → Name → Badge
          // The Naive UI chevron appears before this (standard tree pattern)
          return h(
            "span",
            { style: { display: "inline-flex", alignItems: "center", gap: "8px" } },
            [
              h(TfoIcon, { icon: folderIcon, style: `font-size: 18px; color: ${folderColor}; flex-shrink: 0;` }),
              h("span", { style: { fontWeight: "700", fontSize: "14px" } }, row.name),
              h(
                NTag,
                {
                  size: "tiny",
                  type: row.status === "up" ? "success" : row.status === "down" ? "error" : "warning",
                  round: true,
                },
                { default: () => t("monitoring.uptime.table.upCount", { up: upCount, total: totalCount }) }
              ),
            ]
          );
        }

        // Endpoint level (leaf) - show name, url, and check interval
        const monitor = row.original;
        return h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "1px" } },
          [
            h("span", { style: { fontWeight: "600", fontSize: "13px" } }, row.name),
            h(NText, { depth: 3, style: "font-size: 11px" }, { default: () => row.url }),
            h(NText, { depth: 3, style: "font-size: 10px" }, { default: () => t("monitoring.uptime.table.checkEvery", { n: monitor?.interval || 60 }) }),
          ]
        );
      },
    },
    {
      title: t("monitoring.uptime.table.status"),
      subtitle: t("monitoring.uptime.table.statusSub"),
      key: "status",
      width: 120,
      align: "center",
      sorter: "default",
      render(row) {
        // Get bullet color based on status: Green=Up, Red=Down, Orange=Issues, Gray=NoData
        const bulletColor = row.status === "up" ? UPTIME_COLORS.up :
          row.status === "down" ? UPTIME_COLORS.down :
            row.status === "degraded" || row.status === "pending" ? UPTIME_COLORS.issues :
              UPTIME_COLORS.noData;

        const statusInfo = MONITOR_STATUS[row.status];

        return h(
          "div",
          { style: { display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" } },
          [
            // Bullet icon
            h("span", {
              style: {
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: bulletColor,
                flexShrink: "0",
              },
            }),
            // Status text
            h(
              NTag,
              {
                type: statusInfo.color as "success" | "warning" | "error" | "info" | "default",
                size: "small",
                round: true,
                bordered: false,
                style: { fontWeight: "600" },
              },
              { default: () => statusInfo.label }
            ),
          ]
        );
      },
    },
    {
      title: t("monitoring.uptime.table.type"),
      subtitle: t("monitoring.uptime.table.typeSub"),
      key: "type",
      width: 110,
      align: "center",
      sorter: "default",
      render(row) {
        if (row.level !== "endpoint") return null;
        const typeInfo = MONITOR_TYPES[row.type];
        // Map type to tag color
        const tagType = row.type === "https" ? "success" :
          row.type === "http" ? "info" :
            row.type === "tcp" ? "warning" :
              row.type === "ping" ? "default" :
                row.type === "dns" ? "info" : "default";
        return h(
          "div",
          { style: { textAlign: "center" } },
          h(
            NTag,
            { type: tagType as "info" | "success" | "warning" | "error" | "default", size: "small", bordered: true },
            { default: () => typeInfo?.label || row.type.toUpperCase() }
          )
        );
      },
    },
    {
      title: t("monitoring.uptime.table.ssl"),
      subtitle: t("monitoring.uptime.table.sslSub"),
      key: "ssl",
      width: 130,
      align: "center",
      sorter: (a, b) => {
        const aDays = sslDaysMap.value.get(a.original?.id ?? "") ?? (a.original?.sslCert?.daysUntilExpiry ?? 9999);
        const bDays = sslDaysMap.value.get(b.original?.id ?? "") ?? (b.original?.sslCert?.daysUntilExpiry ?? 9999);
        return aDays - bDays;
      },
      render(row) {
        if (row.level !== "endpoint") return null;
        const monitor = row.original;
        if (!monitor) return null;

        // Only HTTPS and ssl_certificate monitors carry SSL info
        if (!["https", "ssl_certificate"].includes(monitor.type)) {
          return h("span", { style: { color: "#6b7280", fontSize: "12px" } }, "—");
        }

        // Prefer ClickHouse-sourced days (from sslDaysMap), fall back to sslCert field
        const chDays = sslDaysMap.value.get(monitor.id);
        const days = chDays ?? monitor.sslCert?.daysUntilExpiry;
        const isValid = days === undefined ? (monitor.sslCert?.valid ?? null) : days > 0;

        // No data yet from ClickHouse and no cached cert
        if (days === undefined && isValid === null) {
          return h("div", { style: { textAlign: "center" } },
            h("span", { style: { color: "#9ca3af", fontSize: "11px" } }, "—")
          );
        }

        // Expired or invalid
        if (days !== undefined && days <= 0) {
          return h("div", { style: { textAlign: "center" } },
            h(NTag, { type: "error", size: "small", round: true, bordered: false },
              { default: () => t("monitoring.uptime.ssl.expired") }
            )
          );
        }
        if (isValid === false) {
          return h("div", { style: { textAlign: "center" } },
            h(NTag, { type: "error", size: "small", round: true, bordered: false },
              { default: () => t("monitoring.uptime.ssl.invalid") }
            )
          );
        }

        const warningDays = monitor.sslExpiryWarningDays ?? 14;
        const color = days === undefined ? "#22c55e"
          : days > 30 ? "#22c55e"
          : days > warningDays ? "#f59e0b"
          : "#ef4444";
        const icon = days === undefined ? "carbon:security"
          : days > 30 ? "carbon:security"
          : days > warningDays ? "carbon:warning"
          : "carbon:warning-filled";

        return h(
          NTooltip,
          { trigger: "hover", placement: "top" },
          {
            trigger: () => h(
              "div",
              { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", cursor: "default" } },
              [
                h("div", { style: { display: "flex", alignItems: "center", gap: "3px" } }, [
                  h(TfoIcon, { icon, style: `font-size: 13px; color: ${color}` }),
                  h("span", { style: { fontWeight: "600", fontSize: "13px", color } },
                    days !== undefined ? `${days}d` : t("monitoring.uptime.ssl.valid")
                  ),
                ]),
                h("span", { style: { fontSize: "10px", color: "#9ca3af" } }, t("monitoring.uptime.ssl.validLower")),
              ]
            ),
            default: () => h("div", { style: { lineHeight: "1.6" } }, [
              monitor.sslCert?.issuer
                ? h("div", { style: { fontWeight: "600" } }, monitor.sslCert.issuer)
                : null,
              days !== undefined
                ? h("div", { style: { color } }, t("monitoring.uptime.ssl.expiresInDays", { n: days }))
                : h("div", { style: { color: "#22c55e" } }, t("monitoring.uptime.ssl.valid")),
              monitor.sslCert?.protocol
                ? h("div", { style: { color: "#9ca3af", fontSize: "11px" } }, monitor.sslCert.protocol)
                : null,
            ]),
          }
        );
      },
    },
    {
      title: t("monitoring.uptime.table.statusPage"),
      subtitle: t("monitoring.uptime.table.statusPageSub"),
      key: "statusPage",
      width: 140,
      align: "center",
      render(row) {
        if (row.level !== "endpoint") return null;
        const monitor = row.original;
        if (!monitor) return null;

        const linkedPages = monitorStatusPageMap.value.get(monitor.id) || [];
        if (linkedPages.length === 0) {
          return h("span", { style: { color: "#6b7280", fontSize: "12px" } }, "—");
        }

        // Assign a deterministic color based on status page slug
        const spColors = ["#6366f1", "#8b5cf6", "#06b6d4", "#0ea5e9", "#10b981", "#f59e0b"];
        return h(
          "div",
          { style: { display: "flex", flexWrap: "wrap", gap: "4px", justifyContent: "center" } },
          linkedPages.map((sp, idx) =>
            h(
              NTag,
              {
                size: "tiny",
                round: true,
                bordered: false,
                color: {
                  color: `${spColors[idx % spColors.length]}20`,
                  textColor: spColors[idx % spColors.length],
                  borderColor: `${spColors[idx % spColors.length]}40`,
                },
                style: { fontWeight: "600", fontSize: "10px" },
              },
              {
                default: () => sp.title.length > 14 ? sp.title.substring(0, 12) + "…" : sp.title,
              }
            )
          )
        );
      },
    },
    {
      title: t("monitoring.uptime.table.uptime24h"),
      subtitle: t("monitoring.uptime.table.uptime24hSub"),
      key: "uptime24h",
      width: 250,
      sorter: (a, b) => {
        const aUptime = a.original?.uptimeStats?.uptime24h || a.avgUptime || 0;
        const bUptime = b.original?.uptimeStats?.uptime24h || b.avgUptime || 0;
        return aUptime - bUptime;
      },
      render(row) {
        const isParent = row.level === "domain" || row.level === "subdomain" || row.level === "environment";
        const barCount = 40;

        // Helper: get heartbeat color
        // Green=up/success, Red=down/failure, Orange=degraded/pending/timeout/error, Gray=paused/unknown/noData
        const hbColor = (status: string) =>
          status === "success" || status === "up" ? UPTIME_COLORS.up :
            status === "failure" || status === "down" ? UPTIME_COLORS.down :
              status === "paused" || status === "unknown" ? UPTIME_COLORS.noData :
                UPTIME_COLORS.issues;

        // Helper: render bars + percentage
        const renderBars = (heartbeats: Array<{ status: string }>, uptime: number, hasData: boolean) => {
          // Take the last barCount heartbeats (oldest→newest left→right)
          const bars = heartbeats.slice(-barCount);
          // Pad with grey if fewer heartbeats than barCount
          const padCount = barCount - bars.length;

          return h(
            "div",
            { style: { display: "flex", alignItems: "center", gap: "12px" } },
            [
              h("span", {
                style: {
                  fontSize: "13px",
                  fontWeight: "600",
                  color: hasData ? getUptimePercentColor(uptime) : UPTIME_COLORS.noData,
                  minWidth: "55px",
                },
              }, hasData ? `${uptime.toFixed(2)}%` : t("monitoring.uptime.table.na")),
              h("div", {
                style: {
                  display: "flex",
                  gap: "1px",
                  alignItems: "center",
                  height: "20px",
                  flex: "1",
                },
              }, [
                // Gray padding bars (no data slots)
                ...Array.from({ length: padCount }, () =>
                  h("div", { style: { width: "3px", height: "100%", backgroundColor: UPTIME_COLORS.noData, borderRadius: "1px", opacity: "0.4" } })
                ),
                // Actual heartbeat bars
                ...bars.map((hb) =>
                  h("div", { style: { width: "3px", height: "100%", backgroundColor: hbColor(hb.status), borderRadius: "1px" } })
                ),
              ]),
            ]
          );
        };

        if (isParent) {
          // Parent row: average heartbeats across ALL children per time slot
          // Each child has up to barCount heartbeats; for each slot position,
          // compute the proportion of success across children → "success" if majority up
          const children = row.children || [];
          const childHeartbeatArrays = children
            .map(c => (c.original?.heartbeats || []).slice(-barCount) as Array<{ status: string }>)
            .filter(hbs => hbs.length > 0);

          const hasData = childHeartbeatArrays.length > 0 || children.some(c =>
            ["up", "down", "degraded"].includes(c.original?.status || "")
          );

          // Build averaged bars: for each bar position, check if majority of children are "success"
          const maxLen = Math.max(...childHeartbeatArrays.map(a => a.length), 0);
          const avgHeartbeats: Array<{ status: string }> = [];
          for (let i = 0; i < maxLen; i++) {
            let successN = 0;
            let totalN = 0;
            for (const childHbs of childHeartbeatArrays) {
              // Align from the right (newest → oldest padding on left)
              const idx = childHbs.length - maxLen + i;
              if (idx >= 0 && idx < childHbs.length) {
                totalN++;
                if (childHbs[idx].status === "success" || childHbs[idx].status === "up") successN++;
              }
            }
            if (totalN === 0) {
              avgHeartbeats.push({ status: "unknown" });
            } else if (successN === totalN) {
              avgHeartbeats.push({ status: "success" });
            } else if (successN === 0) {
              avgHeartbeats.push({ status: "failure" });
            } else {
              // Partial: some up some down → degraded (orange)
              avgHeartbeats.push({ status: "degraded" });
            }
          }

          // Compute overall uptime% as average across all children's heartbeats
          const allHeartbeats = childHeartbeatArrays.flat();
          const totalSuccess = allHeartbeats.filter(hb => hb.status === "success" || hb.status === "up").length;
          const uptime = allHeartbeats.length > 0
            ? (totalSuccess / allHeartbeats.length) * 100
            : (hasData
              ? children.reduce((acc, c) => {
                const m = c.original;
                return acc + (m?.status === "up" ? 100 : m?.status === "degraded" ? 95 : 0);
              }, 0) / (children.length || 1)
              : 0);

          return renderBars(avgHeartbeats, uptime, hasData);
        }

        // Endpoint row — use actual heartbeats from check history
        const monitor = row.original;
        const heartbeats: Array<{ status: string }> = monitor?.heartbeats || [];
        const hasData = heartbeats.length > 0 || ["up", "down", "degraded"].includes(monitor?.status || "");

        // Compute uptime % from heartbeats
        let uptime = 0;
        if (heartbeats.length > 0) {
          const successCount = heartbeats.filter(hb => hb.status === "success").length;
          uptime = (successCount / heartbeats.length) * 100;
        } else if (monitor?.status === "up") {
          uptime = 100;
        } else if (monitor?.status === "degraded") {
          uptime = 95;
        }

        return renderBars(heartbeats, uptime, hasData);
      },
    },
    {
      title: t("monitoring.uptime.table.response"),
      subtitle: t("monitoring.uptime.table.responseSub"),
      key: "lastResponseTime",
      width: 120,
      align: "center",
      sorter: (a, b) => {
        const aTime = a.original?.lastResponseTime || 0;
        const bTime = b.original?.lastResponseTime || 0;
        return aTime - bTime;
      },
      render(row) {
        if (row.level !== "endpoint") return null;
        const monitor = row.original;
        if (!monitor?.lastResponseTime) return h("div", { style: { textAlign: "center" } }, "-");

        const ms = monitor.lastResponseTime;
        let color = "#22c55e"; // green for fast
        if (ms > 500) color = "#f59e0b"; // yellow for medium
        if (ms > 1000) color = "#ef4444"; // red for slow

        return h(
          "div",
          { style: { textAlign: "center" } },
          h("span", { style: { fontWeight: "600", color } }, `${ms}ms`)
        );
      },
    },
    {
      title: t("monitoring.uptime.table.lastCheck"),
      subtitle: t("monitoring.uptime.table.lastCheckSub"),
      key: "lastCheckAt",
      width: 160,
      sorter: (a, b) => {
        const aTime = a.original?.lastCheckAt || 0;
        const bTime = b.original?.lastCheckAt || 0;
        return aTime - bTime;
      },
      render(row) {
        if (row.level !== "endpoint") return null;
        const monitor = row.original;
        if (!monitor?.lastCheckAt) return h(NText, { depth: 3 }, { default: () => t("monitoring.uptime.table.never") });

        // Standard timezone-aware `yyyy-mm-dd hh:mm:ss` cell (Inter, 11.52px,
        // tabular) — same treatment as the Logs "Timestamp" column.
        return timeCell(monitor.lastCheckAt);
      },
    },
    {
      title: t("monitoring.uptime.table.action"),
      subtitle: t("monitoring.uptime.table.actionSub"),
      key: "actions",
      width: 100,
      align: 'center',
      fixed: "right" as const,
      render(row) {
        // Don't show actions for group parent rows
        if (row.level === "domain" || row.level === "subdomain" || row.level === "environment") return null;

        const monitor = row.original;
        if (!monitor) return null;

        const dropdownOptions = [
          {
            label: t("monitoring.uptime.actions.details"),
            key: "details",
            icon: () => h(TfoIcon, { icon: "carbon:magnify", style: "font-size: 16px" }),
          },
          {
            label: t("monitoring.uptime.actions.edit"),
            key: "edit",
            icon: () => h(TfoIcon, { icon: "carbon:edit", style: "font-size: 16px" }),
          },
          {
            label: monitor.isPaused ? t("monitoring.uptime.actions.resume") : t("monitoring.uptime.actions.pause"),
            key: monitor.isPaused ? "resume" : "pause",
            icon: () => h(TfoIcon, { icon: monitor.isPaused ? "carbon:play" : "carbon:pause", style: "font-size: 16px" }),
          },
          { type: "divider", key: "d1" },
          {
            label: t("monitoring.uptime.actions.delete"),
            key: "delete",
            icon: () => h(TfoIcon, { icon: "carbon:trash-can", style: "font-size: 16px; color: #ef4444" }),
          },
        ];

        const handleSelect = (key: string) => {
          switch (key) {
            case "details":
              actions.select(monitor);
              break;
            case "edit":
              actions.edit(monitor);
              break;
            case "pause":
              actions.pause(monitor);
              break;
            case "resume":
              actions.resume(monitor);
              break;
            case "delete":
              dialog.warning({
                title: t("monitoring.uptime.deleteDialog.title"),
                content: t("monitoring.uptime.deleteDialog.content", { name: monitor.name }),
                positiveText: t("monitoring.uptime.actions.delete"),
                negativeText: t("common.cancel"),
                onPositiveClick: () => actions.delete(monitor),
              });
              break;
          }
        };

        return h(
          NDropdown,
          {
            options: dropdownOptions,
            trigger: "click",
            onSelect: handleSelect,
          },
          {
            default: () =>
              h(
                NButton,
                { size: "small", quaternary: true },
                { icon: () => h(TfoIcon, { icon: "carbon:overflow-menu-vertical", style: "font-size: 18px" }) }
              ),
          }
        );
      },
    },
  ]);

  return {
    columns,
    getUptimePercentColor,
  };
}
