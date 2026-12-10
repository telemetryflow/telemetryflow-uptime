<script setup lang="ts">
// Status Page — Basic Information. Colorful key/value section via the standard
// TfoKeyValueColor. Colored badges (visibility, status, custom-domain
// verification) and the custom-domain code are preserved through named slots.
import { computed } from "vue";
import { NTag } from "naive-ui";
import type { StatusPage } from "@/types/statuspage";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform/components/tables/TfoKeyValueColor.vue";
import { formatTimestamp } from "./useStatusPageDetail";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const props = defineProps<{
  statusPage: StatusPage;
  statusInfo: { label: string; icon: string; color: string };
  pageStatus: { color: string; bg: string; borderColor: string };
}>();

const basicRows = computed<ColorKeyValueRow[]>(() => {
  const sp = props.statusPage;
  const rows: ColorKeyValueRow[] = [
    {
      key: t("monitoring.statusPage.visibility"),
      value: sp.isPublic
        ? t("monitoring.statusPage.public")
        : t("monitoring.statusPage.private"),
      icon: sp.isPublic ? "carbon:globe" : "carbon:password",
      iconColor: sp.isPublic ? "#22c55e" : "#9ca3af",
      slot: "visibility",
    },
    {
      key: t("monitoring.statusPage.status"),
      value: props.statusInfo.label,
      icon: props.statusInfo.icon,
      iconColor: props.pageStatus.color,
      slot: "status",
    },
    {
      key: t("monitoring.statusPage.statusPageId"),
      value: sp.id,
      icon: "carbon:hashtag",
      iconColor: "#6366f1",
      mono: true,
    },
    {
      key: t("monitoring.statusPage.titleLabel"),
      value: sp.title,
      icon: "carbon:text-annotation-toggle",
      iconColor: "#3b82f6",
    },
    {
      key: t("monitoring.statusPage.slug"),
      value: `/status/${sp.slug}`,
      icon: "carbon:link",
      iconColor: "#06b6d4",
      mono: true,
    },
  ];
  if (sp.description) {
    rows.push({
      key: t("monitoring.statusPage.description"),
      value: sp.description,
      icon: "carbon:document",
      iconColor: "#0ea5e9",
    });
  }
  if (sp.customDomain) {
    rows.push({
      key: t("monitoring.statusPage.customDomain"),
      value: sp.customDomain,
      icon: "carbon:wikis",
      iconColor: "#8b5cf6",
      slot: "domain",
    });
  }
  rows.push({
    key: t("monitoring.statusPage.created"),
    value: formatTimestamp(sp.createdAt),
    icon: "carbon:calendar",
    iconColor: "#f59e0b",
    mono: true,
  });
  return rows;
});
</script>

<template>
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('monitoring.statusPage.basicInformation')"
      icon="carbon:information"
      :rows="basicRows"
    >
      <template #value-visibility>
        <NTag
          :bordered="false"
          size="small"
          round
          :style="{
            backgroundColor: statusPage.isPublic ? 'rgba(34, 197, 94, 0.1)' : 'rgba(156, 163, 175, 0.1)',
            color: statusPage.isPublic ? '#22c55e' : '#9ca3af',
          }"
        >
          <template #icon>
            <TfoIcon :icon="statusPage.isPublic ? 'carbon:globe' : 'carbon:password'" />
          </template>
          {{ statusPage.isPublic ? t('monitoring.statusPage.public') : t('monitoring.statusPage.private') }}
        </NTag>
      </template>
      <template #value-status>
        <NTag
          :bordered="false"
          size="small"
          round
          :style="{ backgroundColor: pageStatus.bg, color: pageStatus.color }"
        >
          <template #icon>
            <TfoIcon :icon="statusInfo.icon" />
          </template>
          {{ statusInfo.label }}
        </NTag>
      </template>
      <template #value-domain>
        <div style="display: flex; align-items: center; gap: 8px">
          <code>{{ statusPage.customDomain }}</code>
          <NTag
            :bordered="false"
            size="tiny"
            round
            :style="{
              backgroundColor: statusPage.customDomainVerified ? 'rgba(34, 197, 94, 0.1)' : 'rgba(245, 158, 11, 0.1)',
              color: statusPage.customDomainVerified ? '#22c55e' : '#f59e0b',
            }"
          >
            <template #icon>
              <TfoIcon :icon="statusPage.customDomainVerified ? 'carbon:checkmark-filled' : 'carbon:warning'" />
            </template>
            {{ statusPage.customDomainVerified ? t('monitoring.statusPage.verified') : t('monitoring.statusPage.pending') }}
          </NTag>
        </div>
      </template>
    </TfoKeyValueColor>
  </div>
</template>
