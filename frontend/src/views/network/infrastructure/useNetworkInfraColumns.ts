import { h, computed, type ComputedRef } from "vue";
import type { DataTableColumns } from "naive-ui";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { createActionColumn, timeCell } from "@/platform";
import type { NicDevice, NicStatus } from "@/api/network-infrastructure";

export type NicDeviceColumn = DataTableColumns<NicDevice>[number] & {
  subtitle?: string;
};

const STATUS_VARIANT: Record<NicStatus, "success" | "warning" | "error" | "info"> = {
  up: "success",
  degraded: "warning",
  down: "error",
  unknown: "info",
};

/**
 * Device inventory datatable columns (datatableId: NIC30001).
 * @param t     the i18n translate function
 * @param onView invoked when the row's view action fires
 * @param onSensors invoked when the row's sensors action fires
 */
export function useNetworkInfraColumns(
  t: (key: string) => string,
  onView: (device: NicDevice) => void,
  onSensors: (device: NicDevice) => void,
): ComputedRef<NicDeviceColumn[]> {
  return computed<NicDeviceColumn[]>(() => [
    {
      title: t("network.infrastructure.table.name"),
      subtitle: t("network.infrastructure.table.nameSub"),
      key: "name",
      minWidth: 220,
      sorter: "default",
      render: (row) =>
        h("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } }, [
          h("span", { style: { fontWeight: 600, fontSize: "0.8125rem" } }, row.name),
          h(
            "span",
            { style: { fontSize: "0.6875rem", color: "var(--n-text-color-3)", fontFamily: "monospace" } },
            row.hostname,
          ),
        ]),
    },
    {
      title: t("network.infrastructure.table.ip"),
      subtitle: t("network.infrastructure.table.ipSub"),
      key: "ip",
      width: 150,
      render: (row) =>
        h("span", { style: { fontFamily: "monospace", fontSize: "0.8125rem" } }, row.ip),
    },
    {
      title: t("network.infrastructure.table.deviceType"),
      subtitle: t("network.infrastructure.table.deviceTypeSub"),
      key: "deviceType",
      width: 150,
      sorter: (a, b) => a.deviceType.localeCompare(b.deviceType),
      render: (row) =>
        h(TfoBadge, { variant: "info" }, { default: () => row.deviceType }),
    },
    {
      title: t("network.infrastructure.table.vendor"),
      subtitle: t("network.infrastructure.table.vendorSub"),
      key: "vendor",
      width: 160,
      sorter: (a, b) => a.vendor.localeCompare(b.vendor),
      render: (row) =>
        h("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } }, [
          h("span", { style: { fontSize: "0.8125rem", fontWeight: 500 } }, row.vendor),
          h("span", { style: { fontSize: "0.6875rem", color: "var(--n-text-color-3)" } }, row.model),
        ]),
    },
    {
      title: t("network.infrastructure.table.status"),
      subtitle: t("network.infrastructure.table.statusSub"),
      key: "status",
      width: 130,
      align: "center",
      sorter: (a, b) => a.status.localeCompare(b.status),
      render: (row) =>
        h(
          TfoBadge,
          { variant: STATUS_VARIANT[row.status] ?? "info" },
          { default: () => t(`network.infrastructure.status.${row.status}`) },
        ),
    },
    {
      title: t("network.infrastructure.table.lastSeen"),
      subtitle: t("network.infrastructure.table.lastSeenSub"),
      key: "lastSeenAt",
      width: 200,
      align: "center",
      sorter: (a, b) => a.lastSeenAt.localeCompare(b.lastSeenAt),
      render: (row) => timeCell(row.lastSeenAt),
    },
    createActionColumn<NicDevice>(
      [
        {
          key: "view",
          icon: "carbon:magnify",
          label: t("network.infrastructure.table.actionView"),
        },
        {
          key: "sensors",
          icon: "carbon:meter-alt",
          label: t("network.infrastructure.table.actionSensors"),
        },
      ],
      (key, row) => {
        if (key === "view") onView(row);
        else if (key === "sensors") onSensors(row);
      },
    ) as NicDeviceColumn,
  ]);
}
