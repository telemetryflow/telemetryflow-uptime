<script setup lang="ts">
import { ref, reactive, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  type FormRules,
} from "naive-ui";
import {
  TfoIcon, TfoModal, TfoForm, TfoFormItem, TfoTextInput, TfoInputNumber,
} from '@/platform'
import TfoVerticalTabs from '@/platform/components/tabs/TfoVerticalTabs.vue';
import { dbMonitoringClickhouseApi } from "@/api/db-monitoring-clickhouse";

const props = defineProps<{
  show: boolean;
  editMode?: boolean;
  initialValue?: Partial<{ id: string; name: string; host: string; httpPort: number; nativePort: number; clusterName: string }> & { id?: string };
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  saved: [instance: any];
}>();

const { t } = useI18n();
const formRef = ref();
const saving = ref(false);
const activeTab = ref("connection");

const formTabs = computed(() => [
  { key: "connection", label: t("monitoring.database.clickhouse.form.tabs.connection"), icon: "carbon:plug" },
  { key: "cluster", label: t("monitoring.database.clickhouse.form.tabs.cluster"), icon: "carbon:network-4" },
]);
const tabDescriptions = computed<Record<string, string>>(() => ({
  connection: t("monitoring.database.clickhouse.form.tabs.connectionDesc"),
  cluster: t("monitoring.database.clickhouse.form.tabs.clusterDesc"),
}));

const form = reactive({
  name: props.initialValue?.name ?? "",
  host: props.initialValue?.host ?? "",
  httpPort: props.initialValue?.httpPort ?? 8123,
  nativePort: props.initialValue?.nativePort ?? 9000,
  clusterName: props.initialValue?.clusterName ?? "",
});

const rules = computed<FormRules>(() => ({
  name: { required: true, message: t('monitoring.database.clickhouse.form.nameRequired'), trigger: "blur" },
  host: { required: true, message: t('monitoring.database.clickhouse.form.hostRequired'), trigger: "blur" },
}));

async function handleSave() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  saving.value = true;
  try {
    let instance;
    if (props.editMode && props.initialValue?.id) {
      instance = await dbMonitoringClickhouseApi.updateInstance(props.initialValue.id, form);
    } else {
      instance = await dbMonitoringClickhouseApi.createInstance(form);
    }
    emit("saved", instance);
    emit("update:show", false);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <TfoModal
    :show="show"
    :mask-closable="false"
    :style="{ maxWidth: '860px', width: '95vw' }"
    :title="editMode ? t('monitoring.database.clickhouse.form.editTitle') : t('monitoring.database.clickhouse.form.addTitle')"
    @update:show="emit('update:show', $event)"
  >
    <TfoForm
      ref="formRef"
      :model="form"
      :rules="rules"
      label-placement="top"
    >
      <TfoVerticalTabs
        v-model="activeTab"
        :tabs="formTabs"
        :descriptions="tabDescriptions"
        boxed
      >
        <template #connection>
          <TfoFormItem
            :label="t('monitoring.database.clickhouse.form.instanceName')"
            path="name"
          >
            <TfoTextInput
              v-model:value="form.name"
              placeholder="clickhouse-analytics-prod"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.host')"
            path="host"
          >
            <TfoTextInput
              v-model:value="form.host"
              placeholder="clickhouse-prod.internal"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.clickhouse.form.httpPort')"
            path="httpPort"
          >
            <TfoInputNumber
              v-model:value="form.httpPort"
              :min="1"
              :max="65535"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.clickhouse.form.nativePort')"
            path="nativePort"
          >
            <TfoInputNumber
              v-model:value="form.nativePort"
              :min="1"
              :max="65535"
            />
          </TfoFormItem>
        </template>

        <template #cluster>
          <TfoFormItem :label="t('monitoring.database.clickhouse.form.clusterName')">
            <TfoTextInput
              v-model:value="form.clusterName"
              placeholder="production"
              clearable
            />
          </TfoFormItem>
        </template>
      </TfoVerticalTabs>
    </TfoForm>

    <template #action>
      <div class="tfo-modal-footer">
        <n-button
          type="primary"
          ghost
          @click="emit('update:show', false)"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </n-button>
        <n-button
          type="primary"
          :loading="saving"
          @click="handleSave"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ editMode ? t('monitoring.database.clickhouse.form.update') : t('monitoring.database.clickhouse.form.register') }}
        </n-button>
      </div>
    </template>
  </TfoModal>
</template>
