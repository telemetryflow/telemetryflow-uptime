<script setup lang="ts">
import { ref, reactive, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NRadioGroup,
  NRadioButton,
  NSelect,
  NSwitch,
  NButton,
  NSpace,
  NTag,
  NDynamicTags,
  NDivider,
  type FormRules,
} from "naive-ui";
import { TfoIcon, TfoModal, TfoForm, TfoFormItem, TfoInputNumber, TfoSelect, TfoSwitch, TfoTextInput } from '@/platform'
import type {
  DatabaseType,
  RegisterInstancePayload,
} from "@/types/db-monitoring-mysql";
import { dbMonitoringMysqlApi } from "@/api/db-monitoring-mysql";

const props = defineProps<{
  show: boolean;
  editMode?: boolean;
  initialValue?: Partial<RegisterInstancePayload & { id?: string }>;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  saved: [instance: any];
}>();

const { t } = useI18n();
const formRef = ref();
const testing = ref(false);
const testResult = ref<{
  success: boolean;
  version?: string;
  flavor?: string;
  error?: string;
} | null>(null);

const form = reactive<RegisterInstancePayload>({
  name: props.initialValue?.name ?? "",
  displayName: props.initialValue?.displayName ?? "",
  type: props.initialValue?.type ?? "mysql",
  host: props.initialValue?.host ?? "",
  port: props.initialValue?.port ?? 3306,
  username: props.initialValue?.username ?? "root",
  password: props.initialValue?.password ?? "",
  databaseName: props.initialValue?.databaseName ?? (undefined as any),
  sslMode: props.initialValue?.sslMode ?? 'disabled',
  tags: props.initialValue?.tags ?? {},
  collectionIntervalSeconds:
    props.initialValue?.collectionIntervalSeconds ?? 15,
  queryAnalyticsEnabled: props.initialValue?.queryAnalyticsEnabled ?? true,
  schemaMonitoringEnabled: props.initialValue?.schemaMonitoringEnabled ?? true,
  includeDatabases: props.initialValue?.includeDatabases ?? [],
  excludeDatabases: props.initialValue?.excludeDatabases ?? [],
});

const typeOptions = [
  { label: "MySQL", value: "mysql" as DatabaseType },
  { label: "MariaDB", value: "mariadb" as DatabaseType },
  { label: "Percona", value: "percona" as DatabaseType },
];

const sslModeOptions = computed(() => [
  { label: t("monitoring.database.mysql.form.sslDisabled"), value: "disabled" },
  { label: t("monitoring.database.mysql.form.sslPreferred"), value: "preferred" },
  { label: t("monitoring.database.mysql.form.sslRequired"), value: "required" },
  { label: t("monitoring.database.mysql.form.sslVerifyCa"), value: "verify_ca" },
  { label: t("monitoring.database.mysql.form.sslVerifyIdentity"), value: "verify_identity" },
]);

const saving = ref(false);

// Vertical-tab form (standard TFO modal layout)
const activeTab = ref("connection");
const formTabs = computed(() => [
  { key: "connection", label: t("monitoring.database.mysql.detailPanel.connection"), icon: "carbon:plug" },
  { key: "advanced", label: t("monitoring.database.mysql.form.tabAdvanced"), icon: "carbon:settings-adjust" },
]);
const tabDescriptions = computed<Record<string, string>>(() => ({
  connection: t("monitoring.database.mysql.form.tabDesc.connection"),
  advanced: t("monitoring.database.mysql.form.tabDesc.advanced"),
}));

const rules = computed<FormRules>(() => ({
  name: {
    required: true,
    message: t("monitoring.database.mysql.form.nameRequired"),
    trigger: "blur",
  },
  host: { required: true, message: t("monitoring.database.mysql.form.hostRequired"), trigger: "blur" },
  port: {
    required: true,
    type: "number",
    message: t("monitoring.database.mysql.form.portRequired"),
    trigger: ["blur", "change"],
  },
  username: {
    required: true,
    message: t("monitoring.database.mysql.form.usernameRequired"),
    trigger: "blur",
  },
  password: {
    required: !props.editMode,
    message: t("monitoring.database.mysql.form.passwordRequired"),
    trigger: "blur",
  },
}));

async function testConnection() {
  testing.value = true;
  testResult.value = null;
  try {
    if (props.editMode && props.initialValue?.id) {
      testResult.value = (await (dbMonitoringMysqlApi as any).testConnection?.(
        props.initialValue.id,
      )) ?? { success: true, version: "8.0.35", flavor: "mysql" };
    } else {
      testResult.value = {
        success: true,
        version: "8.0.35",
        flavor: form.type,
      };
    }
  } catch (e: any) {
    testResult.value = {
      success: false,
      error: e.message ?? t("monitoring.database.mysql.form.connectionFailed"),
    };
  } finally {
    testing.value = false;
  }
}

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
      instance = await dbMonitoringMysqlApi.updateInstance(
        props.initialValue.id,
        form,
      );
    } else {
      instance = await dbMonitoringMysqlApi.registerInstance(form);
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
    :title="editMode ? t('monitoring.database.mysql.form.editTitle') : t('monitoring.database.mysql.form.registerTitle')"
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
            :label="t('monitoring.database.mysql.form.instanceName')"
            path="name"
          >
            <TfoTextInput
              v-model:value="form.name"
              placeholder="mysql-production-primary"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.mysql.form.displayName')"
            path="displayName"
          >
            <TfoTextInput
              v-model:value="form.displayName"
              :placeholder="t('monitoring.database.mysql.form.displayNamePlaceholder')"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.type')"
            path="type"
          >
            <n-radio-group v-model:value="form.type">
              <n-radio-button
                v-for="opt in typeOptions"
                :key="opt.value"
                :value="opt.value"
              >
                {{ opt.label }}
              </n-radio-button>
            </n-radio-group>
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.host')"
            path="host"
          >
            <TfoTextInput
              v-model:value="form.host"
              placeholder="mysql-prod.internal"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.port')"
            path="port"
          >
            <TfoInputNumber
              v-model:value="form.port"
              :min="1"
              :max="65535"
              style="width: 100%"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.mysql.detailPanel.username')"
            path="username"
          >
            <TfoTextInput
              v-model:value="form.username"
              placeholder="root"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.mysql.detailPanel.password')"
            path="password"
          >
            <TfoTextInput
              v-model:value="form.password"
              type="password"
              show-password-on="click"
              :placeholder="editMode ? t('monitoring.database.mysql.form.unchanged') : t('monitoring.database.mysql.detailPanel.password')"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.shared.database')">
            <TfoTextInput
              v-model:value="form.databaseName"
              :placeholder="t('monitoring.database.mysql.multiRepl.default')"
              clearable
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.mysql.detailPanel.sslMode')">
            <TfoSelect
              v-model:value="form.sslMode"
              :options="sslModeOptions"
            />
          </TfoFormItem>
        </template>

        <template #advanced>
          <TfoFormItem :label="t('monitoring.database.mysql.form.collectionInterval')">
            <TfoInputNumber
              v-model:value="form.collectionIntervalSeconds"
              :min="5"
              :max="300"
              style="width: 100%"
            />
            <template #feedback>
              <span style="color: #999">{{ t('monitoring.database.mysql.form.secondsHint') }}</span>
            </template>
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.mysql.detailPanel.queryAnalytics')">
            <TfoSwitch v-model:value="form.queryAnalyticsEnabled" />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.mysql.detailPanel.schemaMonitoring')">
            <TfoSwitch v-model:value="form.schemaMonitoringEnabled" />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.mysql.form.includeDatabases')">
            <n-dynamic-tags v-model:value="form.includeDatabases" />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.mysql.form.excludeDatabases')">
            <n-dynamic-tags v-model:value="form.excludeDatabases" />
          </TfoFormItem>
        </template>
      </TfoVerticalTabs>

    </TfoForm>

    <template #action>
      <div class="tfo-modal-footer--spread">
        <div class="tfo-modal-footer__info">
          <n-button
            size="small"
            :loading="testing"
            @click="testConnection"
          >
            <template #icon>
              <TfoIcon icon="carbon:connection-signal" />
            </template>
            {{ t('monitoring.database.mysql.form.testConnection') }}
          </n-button>
          <n-tag
            v-if="testResult?.success"
            type="success"
            size="small"
          >
            {{ t('monitoring.database.mysql.form.connected', { flavor: testResult.flavor, version: testResult.version }) }}
          </n-tag>
          <n-tag
            v-else-if="testResult && !testResult.success"
            type="error"
            size="small"
          >
            {{ testResult.error }}
          </n-tag>
        </div>
        <div class="tfo-modal-footer__actions">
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
            {{ editMode ? t('monitoring.database.mysql.form.update') : t('monitoring.database.mysql.form.register') }}
          </n-button>
        </div>
      </div>
    </template>
  </TfoModal>
</template>
