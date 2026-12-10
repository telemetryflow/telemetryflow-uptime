<script setup lang="ts">
import { onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useNotificationFamilyTabs } from "@/composables/useNotificationFamilyTabs";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs, TfoButton } from "@/platform";
import type { ShortcutTab } from "@/platform";
import { provideNotificationChannelsState } from "./useNotificationChannelsState";
import ChannelModal from "./ChannelModal.vue";
import NotificationChannelsStatsCards from "./components/NotificationChannelsStatsCards.vue";
import NotificationChannelsDefaultsCard from "./components/NotificationChannelsDefaultsCard.vue";
import NotificationChannelsDataTable from "./components/NotificationChannelsDataTable.vue";
import NotificationChannelDetailDrawer from "./components/NotificationChannelDetailDrawer.vue";

const { t } = useI18n();
const state = provideNotificationChannelsState();

onMounted(() => {
  state.initialize();
});

// Shared shortcut rail — jump between all Alerts-family surfaces
const notificationShortcutTabs = useNotificationFamilyTabs();
</script>

<template>
  <div class="page notification-channels-view">
    <TfoPageHeader
      :title="t('page.notifications.title')"
      icon="carbon:notification"
      :subtitle="t('page.notifications.subtitle')"
    >
      <template #actions>
        <TfoButton
          variant="primary"
          @click="state.openAddModal"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('settings.notifications.actions.addChannel') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoShortcutTabs :tabs="notificationShortcutTabs" />

    <NotificationChannelsStatsCards />
    <NotificationChannelsDefaultsCard />
    <NotificationChannelsDataTable />

    <ChannelModal
      v-model:show="state.showModal"
      :editing-channel="state.editingChannel"
      @save="state.handleModalSave"
    />

    <NotificationChannelDetailDrawer />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-channels/index.scss"></style>
