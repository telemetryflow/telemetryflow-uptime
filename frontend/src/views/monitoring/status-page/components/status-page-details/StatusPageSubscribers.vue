<script setup lang="ts">
import { ref, computed } from "vue";
import { NButton, NTag, NPopconfirm, NInput } from "naive-ui";
import { TfoSelect, TfoSectionLabel } from "@/platform";
import type { Subscriber, SubscriptionType, NotificationType } from "@/types/statuspage";
import { formatTimestamp, type AddSubscriberPayload } from "./useStatusPageDetail";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

defineProps<{
  subscribers: Subscriber[];
  subscriberCount: number;
  subscriberLoading: boolean;
}>();

const emit = defineEmits<{
  add: [payload: AddSubscriberPayload];
  remove: [id: string];
}>();

// Add subscriber form (local presentation state)
const showAddSubscriber = ref(false);
const addSubscriberLoading = ref(false);
const newSubscriberType = ref<SubscriptionType>("email");
const newSubscriberEmail = ref("");
const newSubscriberWebhookUrl = ref("");
const newSubscriberNotificationType = ref<NotificationType>("all");

const notificationTypeOptions = computed(() => [
  { label: t('monitoring.statusPage.notifyAll'), value: "all" },
  { label: t('monitoring.statusPage.notifyIncidentsOnly'), value: "incidents_only" },
  { label: t('monitoring.statusPage.notifyMaintenanceOnly'), value: "maintenance_only" },
]);

const subscriptionTypeOptions = computed(() => [
  { label: t('monitoring.statusPage.email'), value: "email" },
  { label: t('monitoring.statusPage.webhook'), value: "webhook" },
]);

function resetAddSubscriberForm() {
  showAddSubscriber.value = false;
  newSubscriberType.value = "email";
  newSubscriberEmail.value = "";
  newSubscriberWebhookUrl.value = "";
  newSubscriberNotificationType.value = "all";
}

async function handleAddSubscriber() {
  const isWebhook = newSubscriberType.value === "webhook";
  const address = isWebhook
    ? newSubscriberWebhookUrl.value.trim()
    : newSubscriberEmail.value.trim();
  if (!address) return;

  addSubscriberLoading.value = true;
  try {
    emit("add", {
      email: isWebhook ? undefined : address,
      webhook_url: isWebhook ? address : undefined,
      subscription_type: newSubscriberType.value,
      notificationType: newSubscriberNotificationType.value,
    });
    resetAddSubscriberForm();
  } finally {
    addSubscriberLoading.value = false;
  }
}
</script>

<template>
  <div class="detail-section">
    <TfoSectionLabel
      icon="carbon:user-multiple"
      :label="t('monitoring.statusPage.subscribers', { n: subscriberCount })"
    >
      <template #actions>
        <NButton
          size="tiny"
          :type="showAddSubscriber ? 'default' : 'primary'"
          secondary
          style="text-transform: none; letter-spacing: normal"
          @click="showAddSubscriber = !showAddSubscriber"
        >
          <template #icon>
            <TfoIcon :icon="showAddSubscriber ? 'carbon:close' : 'carbon:add'" />
          </template>
          {{ showAddSubscriber ? t('common.cancel') : t('monitoring.statusPage.add') }}
        </NButton>
      </template>
    </TfoSectionLabel>

    <!-- Add Subscriber Form -->
    <div
      v-if="showAddSubscriber"
      class="add-subscriber-form"
    >
      <div class="add-subscriber-row">
        <TfoSelect
          v-model:value="newSubscriberType"
          :options="subscriptionTypeOptions"
          size="small"
          style="width: 120px"
        />
        <NInput
          v-if="newSubscriberType === 'email'"
          v-model:value="newSubscriberEmail"
          size="small"
          placeholder="email@example.com"
          style="flex: 1"
        />
        <NInput
          v-else
          v-model:value="newSubscriberWebhookUrl"
          size="small"
          placeholder="https://hooks.example.com/..."
          style="flex: 1"
        />
      </div>
      <div class="add-subscriber-row">
        <TfoSelect
          v-model:value="newSubscriberNotificationType"
          :options="notificationTypeOptions"
          size="small"
          style="flex: 1"
          :placeholder="t('monitoring.statusPage.notificationType')"
        />
        <NButton
          type="primary"
          size="small"
          :loading="addSubscriberLoading"
          :disabled="newSubscriberType === 'email' ? !newSubscriberEmail.trim() : !newSubscriberWebhookUrl.trim()"
          @click="handleAddSubscriber"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('monitoring.statusPage.add') }}
        </NButton>
      </div>
    </div>

    <div class="subscribers-container">
      <div
        v-if="subscriberLoading"
        class="subscribers-loading"
      >
        <TfoIcon
          icon="carbon:renew"
          class="spin-icon"
        />
        <span>{{ t('monitoring.statusPage.loadingSubscribers') }}</span>
      </div>
      <div
        v-else-if="subscribers.length === 0"
        class="subscribers-empty"
      >
        <TfoIcon
          icon="carbon:user-multiple"
          class="empty-icon"
        />
        <span>{{ t('monitoring.statusPage.noSubscribersYet') }}</span>
      </div>
      <div
        v-else
        class="subscribers-list"
      >
        <div
          v-for="sub in subscribers"
          :key="sub.id"
          class="subscriber-item"
        >
          <div class="subscriber-info">
            <div class="subscriber-icon">
              <TfoIcon :icon="sub.subscriptionType === 'webhook' ? 'carbon:webhook' : 'carbon:email'" />
            </div>
            <div class="subscriber-details">
              <div class="subscriber-address">
                <code>{{ sub.subscriptionType === 'webhook' ? sub.webhookUrl : sub.email }}</code>
              </div>
              <div class="subscriber-meta">
                <NTag
                  :type="sub.isConfirmed ? 'success' : 'warning'"
                  size="tiny"
                  :bordered="false"
                >
                  {{ sub.isConfirmed ? t('monitoring.statusPage.confirmed') : t('monitoring.statusPage.pending') }}
                </NTag>
                <NTag
                  size="tiny"
                  :bordered="false"
                >
                  {{ sub.subscriptionType === 'webhook' ? t('monitoring.statusPage.webhook') : t('monitoring.statusPage.email') }}
                </NTag>
                <span class="subscriber-date">{{ formatTimestamp(sub.createdAt) }}</span>
              </div>
            </div>
          </div>
          <NPopconfirm @positive-click="emit('remove', sub.id)">
            <template #trigger>
              <NButton
                size="tiny"
                type="error"
                quaternary
              >
                <template #icon>
                  <TfoIcon icon="carbon:trash-can" />
                </template>
              </NButton>
            </template>
            {{ t('monitoring.statusPage.removeSubscriberConfirm') }}
          </NPopconfirm>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
