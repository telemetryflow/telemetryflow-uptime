<script setup lang="ts">
/**
 * AgentsTable — registered-agent list. TfoDataTable with two-line headers,
 * adaptive scroll-x, kind/source/status tags, a timezone-aware updated cell,
 * and a standard right-pinned action column (View via carbon:magnify).
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell, createActionColumn } from "@/platform";
import type { RegisteredAgent } from "@/api/ai-obs-monitors";

const { t } = useI18n();

const props = defineProps<{
  rows: RegisteredAgent[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  view: [agent: RegisteredAgent];
}>();

const statusType = (
  s: string,
): "success" | "warning" | "error" | "default" =>
  s === "active" ? "success" : s === "paused" ? "warning" : "default";

const columns = computed(() => [
  {
    title: t("aiObsAgents.table.name"),
    subtitle: t("aiObsAgents.table.nameSub"),
    key: "name",
    width: 240,
    ellipsis: { tooltip: true },
    sorter: (a: RegisteredAgent, b: RegisteredAgent) => a.name.localeCompare(b.name),
    render: (row: RegisteredAgent) => h("span", { class: "strong" }, row.name),
  },
  {
    title: t("aiObsAgents.table.slug"),
    subtitle: t("aiObsAgents.table.slugSub"),
    key: "slug",
    width: 200,
    ellipsis: { tooltip: true },
    render: (row: RegisteredAgent) => h("span", { class: "mono" }, row.slug),
  },
  {
    title: t("aiObsAgents.table.kind"),
    subtitle: t("aiObsAgents.table.kindSub"),
    key: "agentKind",
    width: 140,
    align: "center" as const,
    render: (row: RegisteredAgent) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () =>
        t(`aiObsAgents.kind.${row.agentKind}`, row.agentKind),
      ),
  },
  {
    title: t("aiObsAgents.table.owner"),
    subtitle: t("aiObsAgents.table.ownerSub"),
    key: "owner",
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: RegisteredAgent) =>
      h("span", {}, row.owner || t("common.unknown")),
  },
  {
    title: t("aiObsAgents.table.source"),
    subtitle: t("aiObsAgents.table.sourceSub"),
    key: "source",
    width: 150,
    align: "center" as const,
    render: (row: RegisteredAgent) =>
      h(NTag, { size: "small", bordered: false }, () =>
        t(`aiObsAgents.source.${camel(row.source)}`, row.source),
      ),
  },
  {
    title: t("aiObsAgents.table.status"),
    subtitle: t("aiObsAgents.table.statusSub"),
    key: "status",
    width: 130,
    align: "center" as const,
    render: (row: RegisteredAgent) =>
      h(NTag, { size: "small", type: statusType(row.status), bordered: false }, () =>
        t(`aiObsAgents.status.${row.status}`, row.status),
      ),
  },
  {
    title: t("aiObsAgents.table.updated"),
    subtitle: t("aiObsAgents.table.updatedSub"),
    key: "updatedAt",
    width: 190,
    render: (row: RegisteredAgent) => timeCell(row.updatedAt),
  },
  createActionColumn<RegisteredAgent>(
    [{ key: "view", icon: "magnify", label: t("common.view") }],
    (key, row) => {
      if (key === "view") emit("view", row);
    },
  ),
]);

function camel(source: string): string {
  // first_party → firstParty, third_party → thirdParty (i18n key mapping)
  return source.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

const scrollX = 240 + 200 + 140 + 180 + 150 + 130 + 190 + 100;
</script>

<template>
  <TfoDataTable
    :title="t('aiObsAgents.table.tableTitle')"
    :subtitle="t('aiObsAgents.table.tableSubtitle')"
    icon="carbon:bot"
    show-count
    :count-label="t('aiObsAgents.table.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: RegisteredAgent) => row.id"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObsAgents.table.searchPlaceholder')"
    exportable
    export-filename="ai-obs-agents"
  />
</template>
