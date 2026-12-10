<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoModal, TfoTextInput, TfoButton } from "@/platform";
import { usePermission } from "@/composables/usePermission";
import type { RemediationPlan } from "@/types/ai-intelligence";

const props = defineProps<{
  plan: RemediationPlan | null;
  action: "approve" | "reject";
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: "confirm", comment?: string): void;
  (e: "cancel"): void;
}>();

const { t } = useI18n();
const { can } = usePermission();
const canWrite = computed(() => can("ai-intelligence:write"));
const comment = ref("");

const title = computed(() =>
  props.action === "approve"
    ? t("aiIntelligence.correctiveMaintenance.approval.approveTitle")
    : t("aiIntelligence.correctiveMaintenance.approval.rejectTitle"),
);
const confirmLabel = computed(() =>
  props.action === "approve"
    ? t("aiIntelligence.correctiveMaintenance.actions.approve")
    : t("aiIntelligence.correctiveMaintenance.actions.reject"),
);
const confirmVariant = computed(() =>
  props.action === "approve" ? ("primary" as const) : ("danger" as const),
);
</script>

<template>
  <TfoModal
    :show="true"
    :title="title"
    :width="480"
    @update:show="emit('cancel')"
  >
      <template v-if="plan">
        <p style="font-size:13px;margin-bottom:12px">
          <strong>{{ plan.title }}</strong>
        </p>
        <NTag
          :type="plan.riskLevel === 'high' ? 'error' : plan.riskLevel === 'medium' ? 'warning' : 'default'"
          size="small"
        >
          {{ t('aiIntelligence.correctiveMaintenance.approval.risk', { risk: plan.riskLevel }) }}
        </NTag>

        <div style="margin-top:16px">
          <p style="font-size:13px;margin-bottom:6px;opacity:0.75">
            {{ t('aiIntelligence.correctiveMaintenance.approval.comment') }}
            <span style="opacity:0.5">{{ t('aiIntelligence.correctiveMaintenance.approval.optional') }}</span>
          </p>
          <TfoTextInput
            v-model:value="comment"
            type="textarea"
            :rows="3"
            :placeholder="t('aiIntelligence.correctiveMaintenance.approval.commentPlaceholder')"
          />
        </div>
      </template>

      <template #action>
        <div class="tfo-modal-footer">
          <TfoButton variant="ghost" @click="emit('cancel')">
            {{ t('common.cancel') }}
          </TfoButton>
          <TfoButton
            :variant="confirmVariant"
            :loading="loading"
            :disabled="!canWrite"
            @click="emit('confirm', comment || undefined)"
          >
            {{ confirmLabel }}
          </TfoButton>
        </div>
      </template>
  </TfoModal>
</template>
