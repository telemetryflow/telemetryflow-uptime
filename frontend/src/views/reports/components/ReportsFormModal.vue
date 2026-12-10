<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useReports } from '../useReportsState';
import { TfoSelect, TfoForm, TfoFormItem, TfoInput, TfoInputNumber } from "@/platform";

const { t } = useI18n();
const {
  showCreateModal,
  createForm,
  editingDefinitionId,
  typeOptions,
  scheduleOptions,
  formatOptions,
  sectionOptions,
  timezoneOptions,
  emailChannelOptions,
  allChannelOptions,
  renderChannelLabel,
  renderChannelTag,
  renderEmailChannelLabel,
  renderEmailChannelTag,
  handleSave,
} = useReports();

const formTabs = computed(() => [
  { key: 'basic', label: t('reports.form.tabs.basic'), icon: 'carbon:report' },
  { key: 'schedule', label: t('reports.form.tabs.schedule'), icon: 'carbon:calendar' },
  { key: 'content', label: t('reports.form.tabs.content'), icon: 'carbon:list-checked' },
  { key: 'delivery', label: t('reports.form.tabs.delivery'), icon: 'carbon:send-alt' },
]);

const tabDescriptions = computed<Record<string, string>>(() => ({
  basic: t('reports.form.tabDescriptions.basic'),
  schedule: t('reports.form.tabDescriptions.schedule'),
  content: t('reports.form.tabDescriptions.content'),
  delivery: t('reports.form.tabDescriptions.delivery'),
}));
</script>

<template>
  <n-modal
    :show="showCreateModal"
    :mask-closable="false"
    :close-on-esc="false"
    preset="card"
    :title="editingDefinitionId ? t('reports.form.editTitle') : t('reports.form.createTitle')"
    style="max-width: 860px; width: 95vw"
    closable
    @update:show="(val: boolean) => { showCreateModal = val }"
    @close="showCreateModal = false"
  >
    <TfoVerticalTabs
      :key="String(showCreateModal)"
      :tabs="formTabs"
      :descriptions="tabDescriptions"
      boxed
      default-tab="basic"
    >
      <!-- Basic Info -->
      <template #basic>
        <TfoForm label-placement="top">
          <TfoFormItem
            :label="t('reports.form.fields.name')"
            required
          >
            <TfoInput
              v-model="createForm.name"
              :placeholder="t('reports.form.fields.namePlaceholder')"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('reports.form.fields.type')">
            <TfoSelect
              v-model:value="createForm.type"
              :options="typeOptions"
              :disabled="!!editingDefinitionId"
              size="medium"
            />
          </TfoFormItem>
        </TfoForm>
      </template>

      <!-- Schedule -->
      <template #schedule>
        <TfoForm label-placement="top">
          <TfoFormItem :label="t('reports.form.fields.schedule')">
            <TfoSelect
              v-model:value="createForm.schedule"
              :options="scheduleOptions"
              size="medium"
            />
          </TfoFormItem>
          <div class="grid grid--2">
            <TfoFormItem :label="t('reports.form.fields.hourUtc')">
              <TfoInputNumber
                v-model:value="createForm.hour"
                :min="0"
                :max="23"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.timezone')">
              <TfoSelect
                v-model:value="createForm.timezone"
                :options="timezoneOptions"
                size="medium"
              />
            </TfoFormItem>
          </div>
          <n-alert
            type="info"
            :show-icon="true"
            :bordered="false"
          >
            {{ t('reports.form.schedulePreview.runs') }}
            <strong>{{ scheduleOptions.find(o => o.value === createForm.schedule)?.label }}</strong>
            {{ t('reports.form.schedulePreview.at') }} <strong>{{ String(createForm.hour).padStart(2, '0') }}:00</strong>
            <strong>{{ createForm.timezone }}</strong>
          </n-alert>
        </TfoForm>
      </template>

      <!-- Content -->
      <template #content>
        <TfoForm label-placement="top">
          <TfoFormItem :label="t('reports.form.fields.sections')">
            <TfoSelect
              v-model:value="createForm.sections"
              :options="sectionOptions"
              multiple
              clearable
              :placeholder="t('reports.form.fields.sectionsPlaceholder')"
              size="medium"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('reports.form.fields.formatAttachment')">
            <TfoSelect
              v-model:value="createForm.format"
              :options="formatOptions"
              size="medium"
            />
          </TfoFormItem>
        </TfoForm>
      </template>

      <!-- Delivery -->
      <template #delivery>
        <TfoForm label-placement="top">
          <TfoFormItem :label="t('reports.form.fields.emailChannels')">
            <TfoSelect
              v-if="emailChannelOptions.length > 0"
              v-model:value="createForm.channelIds"
              :options="emailChannelOptions"
              :render-label="renderEmailChannelLabel"
              :render-tag="renderEmailChannelTag"
              multiple
              clearable
              :placeholder="t('reports.form.fields.emailChannelsPlaceholder')"
              size="medium"
            />
            <n-alert
              v-else
              type="warning"
              :show-icon="true"
            >
              {{ t('reports.form.noEmailChannels.before') }}
              <strong>{{ t('reports.form.channelSettingsPath') }}</strong> {{ t('reports.form.noEmailChannels.after') }}
            </n-alert>
          </TfoFormItem>
          <TfoFormItem :label="t('reports.form.fields.otherChannels')">
            <TfoSelect
              v-if="allChannelOptions.length > 0"
              v-model:value="createForm.notificationChannelIds"
              :options="allChannelOptions"
              :render-label="renderChannelLabel"
              :render-tag="renderChannelTag"
              multiple
              clearable
              :placeholder="t('reports.form.fields.otherChannelsPlaceholder')"
              size="medium"
            />
            <n-alert
              v-else
              type="info"
              :show-icon="true"
            >
              {{ t('reports.form.noOtherChannels.before') }}
              <strong>{{ t('reports.form.channelSettingsPath') }}</strong>.
            </n-alert>
          </TfoFormItem>
          <n-alert
            type="info"
            :show-icon="true"
            :bordered="false"
          >
            {{ t('reports.form.deliveryHint') }}
          </n-alert>
        </TfoForm>
      </template>
    </TfoVerticalTabs>

    <template #footer>
      <div class="tfo-modal-footer">
        <TfoButton
          variant="ghost"
          @click="showCreateModal = false"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </TfoButton>
        <TfoButton
          variant="primary"
          :disabled="!createForm.name.trim()"
          @click="handleSave"
        >
          <template #icon-left>
            <TfoIcon :icon="editingDefinitionId ? 'carbon:save' : 'carbon:add'" />
          </template>
          {{ editingDefinitionId ? t('common.saveChanges') : t('reports.actions.createReport') }}
        </TfoButton>
      </div>
    </template>
  </n-modal>
</template>
