<script setup lang="ts">
// Status Page — Branding. Colorful key/value section via TfoKeyValueColor.
// The brand color keeps its swatch + hex through a named slot.
import { computed } from "vue";
import type { StatusPage } from "@/types/statuspage";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform/components/tables/TfoKeyValueColor.vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const props = defineProps<{
  branding: StatusPage["branding"];
}>();

const brandingRows = computed<ColorKeyValueRow[]>(() => {
  const b = props.branding;
  const rows: ColorKeyValueRow[] = [
    {
      key: t("monitoring.statusPage.brandColor"),
      value: b.brandColor,
      icon: "carbon:color-palette",
      iconColor: "#ec4899",
      slot: "brandColor",
    },
  ];
  if (b.headerText) {
    rows.push({
      key: t("monitoring.statusPage.headerText"),
      value: b.headerText,
      icon: "carbon:text-font",
      iconColor: "#3b82f6",
    });
  }
  if (b.footerText) {
    rows.push({
      key: t("monitoring.statusPage.footerText"),
      value: b.footerText,
      icon: "carbon:text-align-left",
      iconColor: "#06b6d4",
    });
  }
  return rows;
});
</script>

<template>
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('monitoring.statusPage.branding')"
      icon="carbon:color-palette"
      :rows="brandingRows"
    >
      <template #value-brandColor>
        <div style="display: flex; align-items: center; gap: 8px">
          <span
            :style="{
              backgroundColor: branding.brandColor,
              width: '20px',
              height: '20px',
              borderRadius: '4px',
              border: '1px solid var(--border)',
              display: 'inline-block',
            }"
          />
          <code>{{ branding.brandColor }}</code>
        </div>
      </template>
    </TfoKeyValueColor>
  </div>
</template>
