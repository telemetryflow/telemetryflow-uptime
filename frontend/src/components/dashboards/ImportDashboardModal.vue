<script setup lang="ts">
/**
 * ImportDashboardModal — import a dashboard from JSON (paste or file upload).
 * Validates the shape via parseDashboardJson before emitting; never partially
 * applies. All-TFO components + i18n.
 */
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoModal from "@/platform/components/overlays/TfoModal.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoTextInput from "@/platform/components/inputs/TfoTextInput.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { parseDashboardJson } from "@/utils/dashboard-io";
import type { Dashboard } from "@/types/dashboard";

const { t } = useI18n();

const show = defineModel<boolean>("show", { default: false });

const emit = defineEmits<{
  import: [payload: Omit<Dashboard, "id" | "createdAt" | "updatedAt">];
}>();

const jsonText = ref("");
const errorKey = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);

const canImport = computed(() => jsonText.value.trim().length > 0);

function pickFile() {
  fileInput.value?.click();
}

function onFileChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    jsonText.value = String(reader.result ?? "");
    errorKey.value = null;
  };
  reader.onerror = () => {
    errorKey.value = "dashboards.io.errorFileRead";
  };
  reader.readAsText(file);
}

function close() {
  show.value = false;
}

function submit() {
  const result = parseDashboardJson(jsonText.value);
  if (!result.ok || !result.data) {
    errorKey.value = result.errorKey ?? "dashboards.io.errorInvalidJson";
    return;
  }
  errorKey.value = null;
  emit("import", result.data);
  jsonText.value = "";
  close();
}
</script>

<template>
  <TfoModal
    :show="show"
    preset="card"
    :title="t('dashboards.io.importTitle')"
    :width="600"
    @update:show="(v: boolean) => (show = v)"
  >
    <div class="import-dashboard">
      <p class="import-dashboard__hint">{{ t("dashboards.io.importHint") }}</p>

      <input
        ref="fileInput"
        type="file"
        accept="application/json,.json"
        class="import-dashboard__file"
        @change="onFileChange"
      />
      <TfoButton
        variant="secondary"
        size="sm"
        @click="pickFile"
      >
        <template #icon>
          <TfoIcon icon="carbon:document-import" />
        </template>
        {{ t("dashboards.io.chooseFile") }}
      </TfoButton>

      <TfoTextInput
        v-model:value="jsonText"
        type="textarea"
        :autosize="{ minRows: 8, maxRows: 16 }"
        :placeholder="t('dashboards.io.pastePlaceholder')"
        @update:value="errorKey = null"
      />

      <div
        v-if="errorKey"
        class="import-dashboard__error"
      >
        <TfoIcon icon="carbon:warning" />
        {{ t(errorKey) }}
      </div>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <TfoButton
          variant="ghost"
          @click="close"
        >
          {{ t("common.cancel") }}
        </TfoButton>
        <TfoButton
          variant="primary"
          :disabled="!canImport"
          @click="submit"
        >
          <template #icon>
            <TfoIcon icon="carbon:upload" />
          </template>
          {{ t("dashboards.io.importAction") }}
        </TfoButton>
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/components/dashboards/import-dashboard-modal.scss"></style>
