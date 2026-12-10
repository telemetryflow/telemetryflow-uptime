<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { brandDefaults } from "@/config";

const { t } = useI18n();

export interface DiscordConfigModel {
  webhookUrl: string;
  username: string;
  avatarUrl: string;
}

const props = defineProps<{ modelValue: DiscordConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: DiscordConfigModel): void;
}>();

function update(partial: Partial<DiscordConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <n-form-item :label="t('settings.notifications.discord.webhookUrl')">
    <n-input
      :value="modelValue.webhookUrl"
      placeholder="https://discord.com/api/webhooks/..."
      @update:value="update({ webhookUrl: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.discord.botUsername')">
    <n-input
      :value="modelValue.username"
      :placeholder="brandDefaults.companyName"
      @update:value="update({ username: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.discord.avatarUrl')">
    <n-input
      :value="modelValue.avatarUrl"
      :placeholder="'https://' + brandDefaults.domain + '/avatar.png'"
      @update:value="update({ avatarUrl: $event })"
    />
  </n-form-item>
</template>
