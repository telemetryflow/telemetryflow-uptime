<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect, TfoButton } from "@/platform";
import { useMessage } from "naive-ui";
import { useAlertsStore } from "@/store";
import { brandDefaults } from "@/config";
import type { NotificationChannel, NotificationChannelType } from "@/types";
import {
  generatePreviewData,
  formatNotificationByType,
} from "@/utils/telemetry/alerts";
import { highlightJsonLine } from "@/utils/json";
import { getApiErrorMessage } from "@/utils/api-error";

import {
  EmailConfig,
  type EmailConfigModel,
  SlackConfig,
  type SlackConfigModel,
  DiscordConfig,
  type DiscordConfigModel,
  MSTeamsConfig,
  type MSTeamsConfigModel,
  ZoomConfig,
  type ZoomConfigModel,
  TelegramConfig,
  type TelegramConfigModel,
  WebhookConfig,
  type WebhookConfigModel,
  PagerDutyConfig,
  type PagerDutyConfigModel,
  OpsGenieConfig,
  type OpsGenieConfigModel,
  ServiceNowConfig,
  type ServiceNowConfigModel,
  JiraConfig,
  type JiraConfigModel,
} from "./components";

const props = defineProps<{
  show: boolean;
  editingChannel: NotificationChannel | null;
}>();

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "save"): void;
}>();

const { t } = useI18n();
const message = useMessage();
const alertsStore = useAlertsStore();
const saving = ref(false);
const testing = ref(false);

const isEditing = computed(() => !!props.editingChannel);
const modalTitle = computed(() =>
  isEditing.value
    ? t("settings.notifications.modal.editTitle")
    : t("settings.notifications.modal.addTitle"),
);

// ─── Shared form state ────────────────────────────────────────────────────────
const channelType = ref<NotificationChannelType>("email");
const channelName = ref("");
const channelDescription = ref("");
const sendResolved = ref(true);
const sendReminder = ref(false);
const reminderInterval = ref("1h");

// ─── Per-channel config models ─────────────────────────────────────────────────
const emailConfig = ref<EmailConfigModel>({
  recipients: [],
  cc: [],
  bcc: [],
  subject: "",
  fromName: brandDefaults.companyName,
  fromEmail: "",
  smtpHost: "smtp.gmail.com",
  smtpPort: 587,
  smtpUser: "",
  smtpPassword: "",
  smtpSecure: false,
});

const slackConfig = ref<SlackConfigModel>({
  webhookUrl: "",
  channel: "",
  username: brandDefaults.botName,
  iconEmoji: ":bell:",
});

const discordConfig = ref<DiscordConfigModel>({
  webhookUrl: "",
  username: brandDefaults.companyName,
  avatarUrl: "",
});

const msteamsConfig = ref<MSTeamsConfigModel>({
  webhookUrl: "",
  title: brandDefaults.alertTitle,
});

const zoomConfig = ref<ZoomConfigModel>({
  webhookUrl: "",
  authToken: "",
  botJid: "",
  headers: "",
});

const telegramConfig = ref<TelegramConfigModel>({
  botToken: "",
  chatId: "",
  parseMode: "HTML",
  disableNotification: false,
});

const webhookConfig = ref<WebhookConfigModel>({
  url: "",
  method: "POST",
  contentType: "json",
  authType: "none",
  authToken: "",
  basicUsername: "",
  basicPassword: "",
  apiKeyHeader: "X-Api-Key",
  apiKeyValue: "",
  signingSecret: "",
  signingHeader: "X-Webhook-Signature",
  headers: "",
  bodyTemplate: "",
  retryCount: 0,
});

const pagerdutyConfig = ref<PagerDutyConfigModel>({
  integrationKey: "",
  severity: "error",
  dedupKey: "",
});

const opsgenieConfig = ref<OpsGenieConfigModel>({
  apiKey: "",
  apiUrl: "https://api.opsgenie.com/v2/alerts",
  priority: "P3",
  tags: "",
});

const servicenowConfig = ref<ServiceNowConfigModel>({
  instanceUrl: "",
  username: "",
  password: "",
  tableName: "incident",
  assignmentGroup: "",
  callerId: "",
  impact: "2",
});

const jiraConfig = ref<JiraConfigModel>({
  baseUrl: "",
  email: "",
  apiToken: "",
  projectKey: "",
  issueType: "Task",
  resolveTransition: "Done",
  labels: "",
});

// ─── Channel type sidebar ─────────────────────────────────────────────────────
const channelTypeOptions = computed<{
  label: string;
  value: NotificationChannelType;
  icon: string;
}[]>(() => [
  { label: t("settings.notifications.types.email"), value: "email", icon: "carbon:email" },
  { label: t("settings.notifications.types.slack"), value: "slack", icon: "carbon:logo-slack" },
  { label: t("settings.notifications.types.discord"), value: "discord", icon: "carbon:logo-discord" },
  { label: t("settings.notifications.types.msteams"), value: "msteams", icon: "mdi:microsoft-teams" },
  { label: t("settings.notifications.types.zoom"), value: "zoom", icon: "mdi:video" },
  { label: t("settings.notifications.types.telegram"), value: "telegram", icon: "mdi:telegram" },
  { label: t("settings.notifications.types.opsgenie"), value: "opsgenie", icon: "simple-icons:opsgenie" },
  { label: t("settings.notifications.types.pagerduty"), value: "pagerduty", icon: "simple-icons:pagerduty" },
  { label: t("settings.notifications.types.servicenow"), value: "servicenow", icon: "simple-icons:now" },
  { label: t("settings.notifications.types.jira"), value: "jira", icon: "simple-icons:jira" },
  { label: t("settings.notifications.types.webhook"), value: "webhook", icon: "carbon:webhook" },
]);

const reminderIntervalOptions = computed(() => [
  { label: t("settings.notifications.options.intervals.15m"), value: "15m" },
  { label: t("settings.notifications.options.intervals.30m"), value: "30m" },
  { label: t("settings.notifications.options.intervals.1h"), value: "1h" },
  { label: t("settings.notifications.options.intervals.2h"), value: "2h" },
  { label: t("settings.notifications.options.intervals.4h"), value: "4h" },
  { label: t("settings.notifications.options.intervals.8h"), value: "8h" },
  { label: t("settings.notifications.options.intervals.24h"), value: "24h" },
]);

function getChannelDescription(type: NotificationChannelType): string {
  const map: Record<NotificationChannelType, string> = {
    email: t("settings.notifications.descriptions.email"),
    slack: t("settings.notifications.descriptions.slack"),
    discord: t("settings.notifications.descriptions.discord"),
    msteams: t("settings.notifications.descriptions.msteams"),
    zoom: t("settings.notifications.descriptions.zoom"),
    telegram: t("settings.notifications.descriptions.telegram"),
    opsgenie: t("settings.notifications.descriptions.opsgenie"),
    pagerduty: t("settings.notifications.descriptions.pagerduty"),
    servicenow: t("settings.notifications.descriptions.servicenow"),
    jira: t("settings.notifications.descriptions.jira"),
    webhook: t("settings.notifications.descriptions.webhook"),
  };
  return map[type] ?? t("settings.notifications.descriptions.default");
}

// ─── Populate / reset ─────────────────────────────────────────────────────────
watch(
  () => props.show,
  (visible) => {
    if (visible && props.editingChannel) {
      populateFromChannel(props.editingChannel);
    } else if (visible) {
      resetForm();
    }
  },
);

function populateFromChannel(ch: NotificationChannel) {
  channelType.value = ch.type;
  channelName.value = ch.name;
  channelDescription.value = ch.description || "";
  sendResolved.value = ch.sendResolved ?? true;
  sendReminder.value = ch.sendReminder ?? false;
  reminderInterval.value = ch.reminderInterval || "1h";

  switch (ch.type) {
    case "email":
      emailConfig.value = {
        recipients: ch.config.recipients ?? [],
        cc: ch.config.cc ?? [],
        bcc: ch.config.bcc ?? [],
        subject: ch.config.subject ?? "",
        fromName: ch.config.fromName ?? brandDefaults.companyName,
        fromEmail: ch.config.fromEmail ?? "",
        smtpHost: ch.config.smtpHost ?? "smtp.gmail.com",
        smtpPort: ch.config.smtpPort ?? 587,
        smtpUser: ch.config.smtpUser ?? "",
        smtpPassword: ch.config.smtpPassword ?? "",
        smtpSecure: ch.config.smtpSecure ?? false,
      };
      break;
    case "slack":
      slackConfig.value = {
        webhookUrl: ch.config.webhookUrl ?? "",
        channel: ch.config.channel ?? "",
        username: ch.config.username ?? brandDefaults.botName,
        iconEmoji: ch.config.iconEmoji ?? ":bell:",
      };
      break;
    case "discord":
      discordConfig.value = {
        webhookUrl: ch.config.webhookUrl ?? "",
        username: ch.config.username ?? brandDefaults.companyName,
        avatarUrl: ch.config.avatarUrl ?? "",
      };
      break;
    case "msteams":
      msteamsConfig.value = {
        webhookUrl: ch.config.webhookUrl ?? "",
        title: ch.config.title ?? brandDefaults.alertTitle,
      };
      break;
    case "zoom":
      zoomConfig.value = {
        webhookUrl: ch.config.webhookUrl ?? "",
        authToken: ch.config.authToken ?? "",
        botJid: ch.config.botJid ?? "",
        headers: ch.config.headers
          ? JSON.stringify(ch.config.headers, null, 2)
          : "",
      };
      break;
    case "telegram":
      telegramConfig.value = {
        botToken: ch.config.botToken ?? "",
        chatId: ch.config.chatId ?? "",
        parseMode: ch.config.parseMode ?? "HTML",
        disableNotification: ch.config.disableNotification ?? false,
      };
      break;
    case "webhook":
      webhookConfig.value = {
        url: ch.config.url ?? "",
        method: ch.config.method ?? "POST",
        contentType: ch.config.contentType ?? "json",
        authType: ch.config.authType ?? "none",
        authToken: ch.config.authToken ?? "",
        basicUsername: ch.config.basicAuth?.username ?? "",
        basicPassword: ch.config.basicAuth?.password ?? "",
        apiKeyHeader: ch.config.apiKey?.header ?? "X-Api-Key",
        apiKeyValue: ch.config.apiKey?.value ?? "",
        signingSecret: ch.config.signingSecret ?? "",
        signingHeader: ch.config.signingHeader ?? "X-Webhook-Signature",
        headers: ch.config.headers
          ? JSON.stringify(ch.config.headers, null, 2)
          : "",
        bodyTemplate: ch.config.bodyTemplate ?? "",
        retryCount: ch.config.retryCount ?? 0,
      };
      break;
    case "pagerduty":
      pagerdutyConfig.value = {
        integrationKey: ch.config.integrationKey ?? "",
        severity: ch.config.severity ?? "error",
        dedupKey: ch.config.dedupKey ?? "",
      };
      break;
    case "opsgenie":
      opsgenieConfig.value = {
        apiKey: ch.config.apiKey ?? "",
        apiUrl: ch.config.apiUrl ?? "https://api.opsgenie.com/v2/alerts",
        priority: ch.config.priority ?? "P3",
        tags: ch.config.tags?.join(", ") ?? "",
      };
      break;
    case "servicenow":
      servicenowConfig.value = {
        instanceUrl: ch.config.instanceUrl ?? "",
        username: ch.config.username ?? "",
        password: ch.config.password ?? "",
        tableName: ch.config.tableName ?? "incident",
        assignmentGroup: ch.config.assignmentGroup ?? "",
        callerId: ch.config.callerId ?? "",
        impact: ch.config.impact ?? "2",
      };
      break;
    case "jira":
      jiraConfig.value = {
        baseUrl: ch.config.baseUrl ?? "",
        email: ch.config.email ?? "",
        apiToken: ch.config.apiToken ?? "",
        projectKey: ch.config.projectKey ?? "",
        issueType: ch.config.issueType ?? "Task",
        resolveTransition: ch.config.resolveTransition ?? "Done",
        labels: ch.config.labels?.join(", ") ?? "",
      };
      break;
  }
}

function resetForm() {
  channelType.value = "email";
  channelName.value = "";
  channelDescription.value = "";
  sendResolved.value = true;
  sendReminder.value = false;
  reminderInterval.value = "1h";

  emailConfig.value = {
    recipients: [],
    cc: [],
    bcc: [],
    subject: "",
    fromName: brandDefaults.companyName,
    fromEmail: "",
    smtpHost: "smtp.gmail.com",
    smtpPort: 587,
    smtpUser: "",
    smtpPassword: "",
    smtpSecure: false,
  };
  slackConfig.value = {
    webhookUrl: "",
    channel: "",
    username: brandDefaults.botName,
    iconEmoji: ":bell:",
  };
  discordConfig.value = {
    webhookUrl: "",
    username: brandDefaults.companyName,
    avatarUrl: "",
  };
  msteamsConfig.value = { webhookUrl: "", title: brandDefaults.alertTitle };
  zoomConfig.value = { webhookUrl: "", authToken: "", botJid: "", headers: "" };
  telegramConfig.value = {
    botToken: "",
    chatId: "",
    parseMode: "HTML",
    disableNotification: false,
  };
  webhookConfig.value = {
    url: "",
    method: "POST",
    contentType: "json",
    authType: "none",
    authToken: "",
    basicUsername: "",
    basicPassword: "",
    apiKeyHeader: "X-Api-Key",
    apiKeyValue: "",
    signingSecret: "",
    signingHeader: "X-Webhook-Signature",
    headers: "",
    bodyTemplate: "",
    retryCount: 0,
  };
  pagerdutyConfig.value = {
    integrationKey: "",
    severity: "error",
    dedupKey: "",
  };
  opsgenieConfig.value = {
    apiKey: "",
    apiUrl: "https://api.opsgenie.com/v2/alerts",
    priority: "P3",
    tags: "",
  };

  servicenowConfig.value = {
    instanceUrl: "",
    username: "",
    password: "",
    tableName: "incident",
    assignmentGroup: "",
    callerId: "",
    impact: "2",
  };
  jiraConfig.value = {
    baseUrl: "",
    email: "",
    apiToken: "",
    projectKey: "",
    issueType: "Task",
    resolveTransition: "Done",
    labels: "",
  };
}

// ─── Build config payload ─────────────────────────────────────────────────────
function buildChannelConfig(): Record<string, unknown> | null {
  switch (channelType.value) {
    case "email": {
      const recipients = emailConfig.value.recipients.filter(Boolean);
      if (recipients.length === 0) return null;
      return {
        recipients,
        cc: emailConfig.value.cc.filter(Boolean).length > 0
          ? emailConfig.value.cc.filter(Boolean)
          : undefined,
        bcc: emailConfig.value.bcc.filter(Boolean).length > 0
          ? emailConfig.value.bcc.filter(Boolean)
          : undefined,
        subject: emailConfig.value.subject || undefined,
        fromName: emailConfig.value.fromName || undefined,
        fromEmail: emailConfig.value.fromEmail || undefined,
        smtpHost: emailConfig.value.smtpHost,
        smtpPort: emailConfig.value.smtpPort,
        smtpUser: emailConfig.value.smtpUser || undefined,
        smtpPassword: emailConfig.value.smtpPassword || undefined,
        smtpSecure: emailConfig.value.smtpSecure,
      };
    }
    case "slack":
      if (!slackConfig.value.webhookUrl.trim()) return null;
      return {
        webhookUrl: slackConfig.value.webhookUrl.trim(),
        channel: slackConfig.value.channel || undefined,
        username: slackConfig.value.username || undefined,
        iconEmoji: slackConfig.value.iconEmoji || undefined,
      };
    case "discord":
      if (!discordConfig.value.webhookUrl.trim()) return null;
      return {
        webhookUrl: discordConfig.value.webhookUrl.trim(),
        username: discordConfig.value.username || undefined,
        avatarUrl: discordConfig.value.avatarUrl || undefined,
      };
    case "msteams":
      if (!msteamsConfig.value.webhookUrl.trim()) return null;
      return {
        webhookUrl: msteamsConfig.value.webhookUrl.trim(),
        title: msteamsConfig.value.title || undefined,
      };
    case "zoom": {
      if (!zoomConfig.value.webhookUrl.trim()) return null;
      let parsedHeaders: Record<string, string> | undefined;
      if (zoomConfig.value.headers.trim()) {
        try {
          parsedHeaders = JSON.parse(zoomConfig.value.headers);
        } catch {
          /* ignore */
        }
      }
      return {
        webhookUrl: zoomConfig.value.webhookUrl.trim(),
        authToken: zoomConfig.value.authToken.trim() || undefined,
        botJid: zoomConfig.value.botJid || undefined,
        headers: parsedHeaders,
      };
    }
    case "telegram":
      if (!telegramConfig.value.botToken || !telegramConfig.value.chatId.trim())
        return null;
      return {
        botToken: telegramConfig.value.botToken,
        chatId: telegramConfig.value.chatId.trim(),
        parseMode: telegramConfig.value.parseMode,
        disableNotification: telegramConfig.value.disableNotification,
      };
    case "webhook": {
      if (!webhookConfig.value.url.trim()) return null;
      let parsedHeaders: Record<string, string> | undefined;
      if (webhookConfig.value.headers.trim()) {
        try {
          parsedHeaders = JSON.parse(webhookConfig.value.headers);
        } catch {
          /* ignore */
        }
      }
      return {
        url: webhookConfig.value.url.trim(),
        method: webhookConfig.value.method,
        contentType: webhookConfig.value.contentType,
        authType: webhookConfig.value.authType,
        authToken:
          webhookConfig.value.authType === "bearer"
            ? webhookConfig.value.authToken
            : undefined,
        basicAuth:
          webhookConfig.value.authType === "basic"
            ? {
                username: webhookConfig.value.basicUsername,
                password: webhookConfig.value.basicPassword,
              }
            : undefined,
        apiKey:
          webhookConfig.value.authType === "apikey"
            ? {
                header: webhookConfig.value.apiKeyHeader || "X-Api-Key",
                value: webhookConfig.value.apiKeyValue,
              }
            : undefined,
        signingSecret: webhookConfig.value.signingSecret.trim() || undefined,
        signingHeader:
          webhookConfig.value.signingSecret.trim()
            ? webhookConfig.value.signingHeader || "X-Webhook-Signature"
            : undefined,
        headers: parsedHeaders,
        bodyTemplate: webhookConfig.value.bodyTemplate.trim() || undefined,
        retryCount: webhookConfig.value.retryCount || undefined,
      };
    }
    case "pagerduty":
      if (!pagerdutyConfig.value.integrationKey.trim()) return null;
      return {
        integrationKey: pagerdutyConfig.value.integrationKey.trim(),
        severity: pagerdutyConfig.value.severity,
        dedupKey: pagerdutyConfig.value.dedupKey.trim() || undefined,
      };
    case "opsgenie":
      if (!opsgenieConfig.value.apiKey.trim()) return null;
      return {
        apiKey: opsgenieConfig.value.apiKey.trim(),
        apiUrl: opsgenieConfig.value.apiUrl || undefined,
        priority: opsgenieConfig.value.priority,
        tags: opsgenieConfig.value.tags.trim()
          ? opsgenieConfig.value.tags.split(",").map((t) => t.trim())
          : undefined,
      };
    case "servicenow":
      if (!servicenowConfig.value.instanceUrl.trim() || !servicenowConfig.value.username || !servicenowConfig.value.password)
        return null;
      return {
        instanceUrl: servicenowConfig.value.instanceUrl.trim(),
        username: servicenowConfig.value.username.trim(),
        password: servicenowConfig.value.password,
        tableName: servicenowConfig.value.tableName.trim() || "incident",
        assignmentGroup: servicenowConfig.value.assignmentGroup.trim() || undefined,
        callerId: servicenowConfig.value.callerId.trim() || undefined,
        impact: servicenowConfig.value.impact,
      };
    case "jira":
      if (!jiraConfig.value.baseUrl.trim() || !jiraConfig.value.email.trim() || !jiraConfig.value.apiToken.trim() || !jiraConfig.value.projectKey.trim())
        return null;
      return {
        baseUrl: jiraConfig.value.baseUrl.trim(),
        email: jiraConfig.value.email.trim(),
        apiToken: jiraConfig.value.apiToken,
        projectKey: jiraConfig.value.projectKey.trim().toUpperCase(),
        issueType: jiraConfig.value.issueType.trim() || "Task",
        resolveTransition: jiraConfig.value.resolveTransition.trim() || "Done",
        labels: jiraConfig.value.labels.trim()
          ? jiraConfig.value.labels.split(",").map((t) => t.trim())
          : undefined,
      };
    default:
      return null;
  }
}

// ─── Test ─────────────────────────────────────────────────────────────────────
async function testCurrentChannel() {
  if (!props.editingChannel || testing.value) return;
  testing.value = true;
  try {
    await alertsStore.testChannel(props.editingChannel.id);
    message.success(t("settings.notifications.messages.testSuccess"));
  } catch (e: any) {
    message.error(e?.message || t("settings.notifications.messages.testFailed"));
  } finally {
    testing.value = false;
  }
}

const canTest = computed(() => !!props.editingChannel && !saving.value);

// ─── Save ─────────────────────────────────────────────────────────────────────
async function saveChannel() {
  if (!channelName.value.trim() || saving.value) return;
  const channelConfig = buildChannelConfig();
  if (!channelConfig) return;

  saving.value = true;
  try {
    if (isEditing.value && props.editingChannel) {
      await alertsStore.updateChannel(props.editingChannel.id, {
        name: channelName.value,
        description: channelDescription.value || undefined,
        sendResolved: sendResolved.value,
        sendReminder: sendReminder.value,
        reminderInterval: sendReminder.value
          ? reminderInterval.value
          : undefined,
        config: channelConfig,
      } as Partial<NotificationChannel>);
      message.success(t("settings.notifications.messages.updateSuccess"));
    } else {
      await alertsStore.addChannel({
        name: channelName.value,
        type: channelType.value,
        description: channelDescription.value || undefined,
        config: channelConfig,
        sendResolved: sendResolved.value,
        sendReminder: sendReminder.value,
        reminderInterval: sendReminder.value
          ? reminderInterval.value
          : undefined,
      });
      message.success(t("settings.notifications.messages.createSuccess"));
    }
    emit("save");
  } catch (e: any) {
    message.error(getApiErrorMessage(e, t("settings.notifications.messages.saveFailed")));
  } finally {
    saving.value = false;
  }
}

// ─── Template preview ─────────────────────────────────────────────────────────
const previewData = generatePreviewData();

const templatePreview = computed(() => {
  const config: Record<string, unknown> = {};
  if (channelType.value === "pagerduty") {
    config.routingKey =
      pagerdutyConfig.value.integrationKey || "YOUR_ROUTING_KEY";
    config.severity = pagerdutyConfig.value.severity;
    config.dedupKey = pagerdutyConfig.value.dedupKey || undefined;
  } else if (channelType.value === "opsgenie") {
    config.priority = opsgenieConfig.value.priority;
    config.tags = opsgenieConfig.value.tags.trim()
      ? opsgenieConfig.value.tags.split(",").map((t) => t.trim())
      : [];
  } else if (channelType.value === "telegram") {
    config.parseMode = telegramConfig.value.parseMode;
  } else if (channelType.value === "servicenow") {
    config.assignmentGroup = servicenowConfig.value.assignmentGroup || undefined;
    config.callerId = servicenowConfig.value.callerId || undefined;
    config.impact = servicenowConfig.value.impact;
  } else if (channelType.value === "jira") {
    config.projectKey = jiraConfig.value.projectKey || "OPS";
    config.issueType = jiraConfig.value.issueType;
    config.labels = jiraConfig.value.labels.trim()
      ? jiraConfig.value.labels.split(",").map((t) => t.trim())
      : [];
  }
  const payload = formatNotificationByType(
    channelType.value,
    previewData,
    config,
  );
  return JSON.stringify(payload, null, 2);
});

const highlightedLines = computed(() =>
  templatePreview.value.split("\n").map((line, i) => ({
    number: i + 1,
    html: highlightJsonLine(line),
  })),
);

async function copyTemplate() {
  try {
    await navigator.clipboard.writeText(templatePreview.value);
    message.success(t("settings.notifications.messages.templateCopied"));
  } catch {
    message.error(t("settings.notifications.messages.copyFailed"));
  }
}

async function pasteTemplate() {
  if (channelType.value !== "webhook") {
    message.warning(t("settings.notifications.messages.pasteWebhookOnly"));
    return;
  }
  try {
    const text = await navigator.clipboard.readText();
    webhookConfig.value.bodyTemplate = text;
    message.success(t("settings.notifications.messages.templatePasted"));
  } catch {
    message.error(t("settings.notifications.messages.pasteFailed"));
  }
}

function handleClose() {
  emit("update:show", false);
}
</script>

<template>
  <n-modal
    :show="show"
    preset="card"
    :title="modalTitle"
    style="max-width: 800px; width: 85%"
    @update:show="handleClose"
  >
    <div class="channel-modal-content">
      <!-- Left Side: Vertical Tabs -->
      <div class="channel-tabs">
        <div
          v-for="opt in channelTypeOptions"
          :key="opt.value"
          class="channel-tab-item"
          :class="{
            active: channelType === opt.value,
            disabled: isEditing && channelType !== opt.value,
          }"
          @click="!isEditing && (channelType = opt.value)"
        >
          <TfoIcon
            :icon="opt.icon"
            class="tab-icon"
          />
          <span class="tab-label">{{ opt.label }}</span>
        </div>
        <div class="channel-type-hint">
          <p>{{ getChannelDescription(channelType) }}</p>
        </div>
      </div>

      <!-- Right Side: Configuration Form -->
      <div class="channel-form">
        <div class="form-box">
          <n-form label-placement="top">
            <!-- Shared Fields -->
            <n-form-item>
              <template #label>
                {{ t('settings.notifications.fields.channelName') }} <span class="required-asterisk">*</span>
              </template>
              <n-input
                v-model:value="channelName"
                :placeholder="t('settings.notifications.fields.channelNamePlaceholder')"
              />
            </n-form-item>
            <n-form-item :label="t('settings.notifications.fields.description')">
              <n-input
                v-model:value="channelDescription"
                type="textarea"
                :placeholder="t('settings.notifications.fields.descriptionPlaceholder')"
                :autosize="{ minRows: 2, maxRows: 3 }"
              />
            </n-form-item>

            <!-- Per-channel Config Components -->
            <EmailConfig
              v-if="channelType === 'email'"
              v-model="emailConfig"
            />
            <SlackConfig
              v-if="channelType === 'slack'"
              v-model="slackConfig"
            />
            <DiscordConfig
              v-if="channelType === 'discord'"
              v-model="discordConfig"
            />
            <MSTeamsConfig
              v-if="channelType === 'msteams'"
              v-model="msteamsConfig"
            />
            <ZoomConfig
              v-if="channelType === 'zoom'"
              v-model="zoomConfig"
            />
            <TelegramConfig
              v-if="channelType === 'telegram'"
              v-model="telegramConfig"
            />
            <WebhookConfig
              v-if="channelType === 'webhook'"
              v-model="webhookConfig"
            />
            <PagerDutyConfig
              v-if="channelType === 'pagerduty'"
              v-model="pagerdutyConfig"
            />
            <OpsGenieConfig
              v-if="channelType === 'opsgenie'"
              v-model="opsgenieConfig"
            />
            <ServiceNowConfig
              v-if="channelType === 'servicenow'"
              v-model="servicenowConfig"
            />
            <JiraConfig
              v-if="channelType === 'jira'"
              v-model="jiraConfig"
            />

            <!-- Notification Options -->
            <n-divider style="margin: 16px 0 12px" />
            <n-form-item :label="t('settings.notifications.options.title')">
              <div class="notification-options">
                <n-checkbox v-model:checked="sendResolved">
                  {{ t('settings.notifications.options.sendResolved') }}
                </n-checkbox>
                <n-checkbox v-model:checked="sendReminder">
                  {{ t('settings.notifications.options.sendReminder') }}
                </n-checkbox>
                <n-form-item
                  v-if="sendReminder"
                  :label="t('settings.notifications.options.reminderInterval')"
                  style="margin-top: 8px; margin-bottom: 0"
                >
                  <TfoSelect
                    v-model:value="reminderInterval"
                    :options="reminderIntervalOptions"
                    style="width: 180px"
                  />
                </n-form-item>
              </div>
            </n-form-item>

            <!-- Message Preview -->
            <n-divider style="margin: 16px 0 12px" />
            <n-collapse>
              <n-collapse-item
                :title="t('settings.notifications.preview.title')"
                name="preview"
              >
                <template #header-extra>
                  <div
                    class="preview-header-actions"
                    @click.stop
                  >
                    <n-tag
                      size="small"
                      :bordered="false"
                      type="info"
                    >
                      {{ channelType.toUpperCase() }}
                    </n-tag>
                    <n-tooltip trigger="hover">
                      <template #trigger>
                        <TfoButton
                          variant="ghost"
                          size="sm"
                          icon-only
                          @click="copyTemplate"
                        >
                          <template #icon-left>
                            <TfoIcon icon="carbon:copy" />
                          </template>
                        </TfoButton>
                      </template>
                      {{ t('settings.notifications.preview.copyTooltip') }}
                    </n-tooltip>
                    <n-tooltip trigger="hover">
                      <template #trigger>
                        <TfoButton
                          variant="ghost"
                          size="sm"
                          icon-only
                          :disabled="channelType !== 'webhook'"
                          @click="pasteTemplate"
                        >
                          <template #icon-left>
                            <TfoIcon icon="carbon:paste" />
                          </template>
                        </TfoButton>
                      </template>
                      {{
                        channelType === "webhook"
                          ? t('settings.notifications.preview.pasteToBody')
                          : t('settings.notifications.preview.pasteWebhookOnly')
                      }}
                    </n-tooltip>
                  </div>
                </template>
                <div class="template-preview">
                  <p class="preview-hint">
                    {{ t('settings.notifications.preview.hint', { type: channelType.toUpperCase() }) }}
                  </p>
                  <div class="template-preview-scroll">
                    <div
                      class="line-numbered-editor-wrapper readonly size-medium"
                    >
                      <div class="line-numbered-editor-numbers">
                        <span
                          v-for="line in highlightedLines"
                          :key="`tpl-${line.number}`"
                          class="line-number"
                        >
                          {{ line.number }}
                        </span>
                      </div>
                      <pre class="line-numbered-editor-content"><span
                        v-for="line in highlightedLines"
                        :key="`hl-${line.number}`"
                        class="json-line"
                        v-html="line.html"
                      /></pre>
                    </div>
                  </div>
                </div>
              </n-collapse-item>
            </n-collapse>
          </n-form>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <TfoButton
          variant="ghost"
          @click="handleClose"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </TfoButton>
        <n-tooltip
          :disabled="canTest"
          trigger="hover"
        >
          <template #trigger>
            <TfoButton
              variant="secondary"
              :disabled="!canTest || testing"
              @click="testCurrentChannel"
            >
              <template #icon-left>
                <TfoIcon :icon="testing ? 'carbon:circle-dash' : 'carbon:send-alt'" />
              </template>
              {{ t('settings.notifications.actions.testChannel') }}
            </TfoButton>
          </template>
          {{ t('settings.notifications.actions.testHint') }}
        </n-tooltip>
        <TfoButton
          variant="primary"
          :disabled="!channelName.trim() || saving"
          @click="saveChannel"
        >
          <template #icon-left>
            <TfoIcon :icon="saving ? 'carbon:circle-dash' : 'carbon:save'" />
          </template>
          {{ isEditing ? t('settings.notifications.actions.updateChannel') : t('settings.notifications.actions.saveChannel') }}
        </TfoButton>
      </div>
    </template>
  </n-modal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-channels/ChannelModal.scss"></style>
