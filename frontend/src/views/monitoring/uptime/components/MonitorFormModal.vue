<script setup lang="ts">
/**
 * Monitor Form Modal - Vertical Tabs Style
 * Thin orchestrator: wires the useMonitorForm composable to the tabbed section
 * components. Form state, validation, submit & test logic live in the composable;
 * each tab's fields live in a dedicated section component.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NModal, NForm, NButton } from "naive-ui";
import type { Monitor, CreateMonitorRequest, UpdateMonitorRequest } from "@/types/uptime";
import {
  useMonitorForm,
  MonitorFormGeneralSection,
  MonitorFormNotificationsSection,
  MonitorFormHttpSection,
  MonitorFormAdvancedSection,
  type FormTab,
} from "./monitor-form";

const props = defineProps<{
  show: boolean;
  monitor?: Monitor | null;
  notificationChannels?: Array<{ id: string; name: string; type: string; enabled: boolean }>;
}>();

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "save", data: CreateMonitorRequest | UpdateMonitorRequest): void;
}>();

const {
  formRef,
  form,
  activeTab,
  formRules,
  isEditMode,
  modalTitle,
  showHttpTab,
  isTesting,
  closeModal,
  handleSave,
  handleTest,
} = useMonitorForm(props, emit);

const { t } = useI18n();

const formTabs = computed<{ key: FormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("monitoring.uptime.form.tabs.general"), icon: "carbon:settings" },
  { key: "notifications", label: t("monitoring.uptime.form.tabs.notifications"), icon: "carbon:notification" },
  { key: "http", label: t("monitoring.uptime.form.tabs.http"), icon: "carbon:http" },
  { key: "advanced", label: t("monitoring.uptime.form.tabs.advanced"), icon: "carbon:settings-adjust" },
]);

const tabDescriptions = computed<Record<FormTab, string>>(() => ({
  general: t("monitoring.uptime.form.tabDescriptions.general"),
  notifications: t("monitoring.uptime.form.tabDescriptions.notifications"),
  http: t("monitoring.uptime.form.tabDescriptions.http"),
  advanced: t("monitoring.uptime.form.tabDescriptions.advanced"),
}));

// The HTTP tab is only selectable when the monitor type is HTTP-based.
const disabledTabs = computed<string[]>(() => (showHttpTab.value ? [] : ["http"]));
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="modalTitle"
    :style="{ maxWidth: '860px', width: '95vw' }"
    @update:show="$emit('update:show', $event)"
  >
    <NForm
      ref="formRef"
      :model="form"
      :rules="formRules"
      label-placement="top"
    >
      <TfoVerticalTabs
        v-model="activeTab"
        :tabs="formTabs"
        :descriptions="tabDescriptions"
        :disabled-tabs="disabledTabs"
        boxed
      >
        <template #general>
          <MonitorFormGeneralSection :form="form" />
        </template>
        <template #notifications>
          <MonitorFormNotificationsSection
            :form="form"
            :notification-channels="notificationChannels"
          />
        </template>
        <template #http>
          <MonitorFormHttpSection :form="form" />
        </template>
        <template #advanced>
          <MonitorFormAdvancedSection :form="form" />
        </template>
      </TfoVerticalTabs>
    </NForm>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          type="primary"
          ghost
          @click="closeModal"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </NButton>
        <NButton
          type="warning"
          ghost
          :loading="isTesting"
          :disabled="!form.url?.trim()"
          class="test-btn"
          @click="handleTest"
        >
          <template #icon>
            <TfoIcon icon="carbon:play-filled-alt" />
          </template>
          {{ t('monitoring.uptime.form.test') }}
        </NButton>
        <NButton
          type="primary"
          :disabled="!isEditMode && !form.name.trim()"
          @click="handleSave"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ isEditMode ? t('common.saveChanges') : t('monitoring.uptime.actions.createMonitor') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorFormModal.scss"></style>
