<script setup lang="ts">
// Operations → Postmortems — thin orchestrator. Incident postmortem documents
// (draft → in_review → published). All state/logic lives in usePostmortemsData;
// each section is a self-contained component wired here.
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { onMounted, watch } from "vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs, TfoFilterSection, TfoBadge, TfoSelect, TfoTextInput, TfoIcon } from "@/platform";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import { useLayoutStore } from "@/platform/stores/layout";
import { PostmortemsStatPanels, PostmortemsChartsSection, PostmortemsListSection, PostmortemDetailPanel } from "./components";
import { usePostmortemsData } from "./usePostmortemsData";
import { alertingApi } from "@/api/alerting";
import type { Postmortem } from "@/api/alerting";

const { t } = useI18n();
const route = useRoute();
const layoutStore = useLayoutStore();
const c = usePostmortemsData();

// Deep-link support: /operations/postmortems/:id opens that exact document's
// panel (incident panel "View Postmortem" routes here with the id).
async function openFromRoute() {
  const id = route.params.id as string | undefined;
  if (!id) {
    c.clearSelection();
    layoutStore.toggleDetailPanel(false);
    return;
  }
  const pm = await alertingApi.getPostmortem(id);
  if (pm) {
    void c.selectPostmortem(pm);
    layoutStore.toggleDetailPanel(true);
  }
}

onMounted(openFromRoute);
// Same-component navigation (:id → list or :id → :id) never re-mounts,
// so react to param changes too.
watch(() => route.params.id, () => void openFromRoute());

function openDetail(pm: Postmortem) {
  void c.selectPostmortem(pm);
  layoutStore.toggleDetailPanel(true);
}

function handleEdit(pm: Postmortem) {
  void c.selectPostmortem(pm);
  layoutStore.toggleDetailPanel(true);
}

const statusOptions = [
  { label: t("operations.postmortems.filter.allStatuses"), value: "all" },
  { label: t("operations.postmortems.status.draft"), value: "draft" },
  { label: t("operations.postmortems.status.inReview"), value: "in_review" },
  { label: t("operations.postmortems.status.published"), value: "published" },
];

// Shared "Alerts family" shortcut rail (single source in useAlertFamilyTabs)
const alertShortcutTabs = useAlertFamilyTabs();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('operations.postmortems.title')"
      icon="document"
      :subtitle="t('operations.postmortems.subtitle')"
    >
      <template #actions>
        <TfoButton
          variant="primary"
          size="sm"
          @click="c.createDraft().then((pm: Postmortem | null) => pm && openDetail(pm))"
        >
          <TfoIcon
            icon="carbon:add"
            :size="14"
          />{{ t('operations.postmortems.actions.new') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoShortcutTabs :tabs="alertShortcutTabs" />

    <PostmortemsStatPanels :cards="c.statCards.value" />

    <TfoFilterSection
      :title="t('operations.postmortems.filter.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="c.filteredPostmortems.value.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ c.filteredPostmortems.value.length }}</span>
          / {{ c.total.value }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="primary"
            size="sm"
            @click="c.applyFilters"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton
            variant="ghost"
            size="sm"
            @click="c.refresh"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" />
            {{ t('operations.postmortems.filter.status') }}
          </label>
          <TfoSelect
            v-model:value="c.statusFilter.value"
            :options="statusOptions"
            size="small"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" />
            {{ t('common.search') }}
          </label>
          <TfoTextInput
            v-model:value="c.search.value"
            clearable
            size="small"
            class="filter-select"
            :placeholder="t('common.searchPlaceholder')"
          />
        </div>
      </div>
    </TfoFilterSection>

    <PostmortemsChartsSection
      :postmortems="c.filteredPostmortems.value"
      :loading="c.loading.value"
    />

    <PostmortemsListSection
      :postmortems="c.filteredPostmortems.value"
      :loading="c.loading.value"
      @row-click="openDetail"
      @edit="handleEdit"
      @delete="(pm: Postmortem) => c.remove(pm.id)"
    />

    <PostmortemDetailPanel
      :postmortem="c.selectedPostmortem.value"
      @save="(id: string, patch: Parameters<typeof c.save>[1]) => c.save(id, patch)"
      @submit="c.submit"
      @publish="c.publish"
      @unpublish="c.unpublish"
      @sync-rca="c.syncRca"
    />
  </div>
</template>
