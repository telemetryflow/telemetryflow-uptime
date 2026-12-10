<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

const { t } = useI18n();

export interface JiraConfigModel {
  baseUrl: string;
  email: string;
  apiToken: string;
  projectKey: string;
  issueType: string;
  resolveTransition: string;
  labels: string;
}

const props = defineProps<{ modelValue: JiraConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: JiraConfigModel): void;
}>();

function update(partial: Partial<JiraConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <n-form-item :label="t('settings.notifications.jira.baseUrl')">
    <n-input
      :value="modelValue.baseUrl"
      :placeholder="t('settings.notifications.jira.baseUrlPlaceholder')"
      @update:value="update({ baseUrl: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:cloud" />
      </template>
    </n-input>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.jira.email')">
    <n-input
      :value="modelValue.email"
      :placeholder="t('settings.notifications.jira.emailPlaceholder')"
      @update:value="update({ email: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.jira.apiToken')">
    <n-input
      :value="modelValue.apiToken"
      type="password"
      show-password-on="click"
      :placeholder="t('settings.notifications.jira.apiTokenPlaceholder')"
      @update:value="update({ apiToken: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:locked" />
      </template>
    </n-input>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.jira.projectKey')">
    <n-input
      :value="modelValue.projectKey"
      :placeholder="t('settings.notifications.jira.projectKeyPlaceholder')"
      @update:value="update({ projectKey: $event.toUpperCase() })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.jira.issueType')">
    <n-input
      :value="modelValue.issueType"
      :placeholder="t('settings.notifications.jira.issueTypePlaceholder')"
      @update:value="update({ issueType: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.jira.resolveTransition')">
    <n-input
      :value="modelValue.resolveTransition"
      :placeholder="t('settings.notifications.jira.resolveTransitionPlaceholder')"
      @update:value="update({ resolveTransition: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.jira.labels')">
    <n-input
      :value="modelValue.labels"
      :placeholder="t('settings.notifications.jira.labelsPlaceholder')"
      @update:value="update({ labels: $event })"
    />
  </n-form-item>
</template>
