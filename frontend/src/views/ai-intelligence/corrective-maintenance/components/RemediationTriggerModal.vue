<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoModal, TfoForm, TfoFormItem, TfoSelect, TfoSwitch, TfoTextInput, TfoButton,
} from "@/platform";
import { usePermission } from "@/composables/usePermission";
import { useAIIntelligenceStore } from "@/store/ai-intelligence";

const emit = defineEmits<{
  (e: "generated"): void;
  (e: "cancel"): void;
}>();

const { t } = useI18n();
const { can } = usePermission();
const canWrite = computed(() => can("ai-intelligence:write"));
const store = useAIIntelligenceStore();

const loading = ref(false);
const triggerType = ref("manual");
const contextInput = ref("");
const notifyOnCreate = ref(true);

const triggerOptions = computed(() => [
  { label: t("aiIntelligence.correctiveMaintenance.trigger.options.manual"), value: "manual" },
  { label: t("aiIntelligence.correctiveMaintenance.trigger.options.anomaly"), value: "anomaly" },
  { label: t("aiIntelligence.correctiveMaintenance.trigger.options.prediction"), value: "prediction" },
  { label: t("aiIntelligence.correctiveMaintenance.trigger.options.alert"), value: "alert" },
]);

async function submit() {
  loading.value = true;
  try {
    await store.generatePlan({
      triggerType: triggerType.value,
      triggerContext: contextInput.value
        ? { description: contextInput.value }
        : undefined,
      notifyOnCreate: notifyOnCreate.value,
    });
    emit("generated");
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <TfoModal
    :show="true"
    :title="t('aiIntelligence.correctiveMaintenance.trigger.title')"
    :width="520"
    @update:show="emit('cancel')"
  >
      <TfoForm label-placement="top">
        <TfoFormItem :label="t('aiIntelligence.correctiveMaintenance.trigger.triggerType')">
          <TfoSelect
            v-model:value="triggerType"
            :options="triggerOptions"
          />
        </TfoFormItem>

        <TfoFormItem :label="t('aiIntelligence.correctiveMaintenance.trigger.context')">
          <TfoTextInput
            v-model:value="contextInput"
            type="textarea"
            :rows="4"
            :placeholder="t('aiIntelligence.correctiveMaintenance.trigger.contextPlaceholder')"
          />
        </TfoFormItem>

        <TfoFormItem :label="t('aiIntelligence.correctiveMaintenance.trigger.notifyOnCreate')">
          <TfoSwitch v-model:value="notifyOnCreate" />
        </TfoFormItem>
      </TfoForm>

      <template #action>
        <div class="tfo-modal-footer">
          <TfoButton variant="ghost" @click="emit('cancel')">
            {{ t('common.cancel') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            :loading="loading"
            :disabled="!canWrite"
            @click="submit"
          >
            {{ t('aiIntelligence.correctiveMaintenance.trigger.generate') }}
          </TfoButton>
        </div>
      </template>
  </TfoModal>
</template>
