<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { useI18n } from "vue-i18n";
import {
  NButton,
  useMessage,
  type FormRules,
} from 'naive-ui';
import {
  TfoIcon, TfoForm, TfoFormItem, TfoTextInput, TfoInputNumber, TfoSelect,
} from '@/platform'
import TfoVerticalTabs from '@/platform/components/tabs/TfoVerticalTabs.vue';
import { useDbPostgresqlStore } from '@/store/db-monitoring-postgresql';
import type { CreateInstancePayload } from '@/types/db-monitoring-postgresql';

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'created'): void;
}>();

const { t } = useI18n();
const store = useDbPostgresqlStore();
const message = useMessage();

const show = ref(true);
const testingConnection = ref(false);
const activeTab = ref('connection');

const formTabs = computed(() => [
  { key: 'connection', label: t('monitoring.database.postgresql.register.tabs.connection'), icon: 'carbon:connection-two-way' },
  { key: 'details', label: t('monitoring.database.postgresql.register.tabs.details'), icon: 'carbon:information' },
]);

const tabDescriptions = computed(() => ({
  connection: t('monitoring.database.postgresql.register.tabs.connectionDesc'),
  details: t('monitoring.database.postgresql.register.tabs.detailsDesc'),
}));

const formValue = reactive<CreateInstancePayload>({
  name: '',
  displayName: '',
  host: '',
  port: 5432,
  user: '',
  password: '',
  dbname: 'postgres',
  sslmode: 'prefer',
  provider: 'self-hosted',
  region: '',
});

const sslOptions = computed(() => [
  { label: t('monitoring.database.postgresql.register.ssl.disable'), value: 'disable' },
  { label: t('monitoring.database.postgresql.register.ssl.allow'), value: 'allow' },
  { label: t('monitoring.database.postgresql.register.ssl.prefer'), value: 'prefer' },
  { label: t('monitoring.database.postgresql.register.ssl.require'), value: 'require' },
  { label: t('monitoring.database.postgresql.register.ssl.verifyCa'), value: 'verify-ca' },
  { label: t('monitoring.database.postgresql.register.ssl.verifyFull'), value: 'verify-full' },
]);

const providerOptions = computed(() => [
  { label: t('monitoring.database.postgresql.register.provider.selfHosted'), value: 'self-hosted' },
  { label: 'AWS RDS', value: 'aws-rds' },
  { label: 'AWS Aurora', value: 'aws-aurora' },
  { label: 'Google Cloud SQL', value: 'gcp-cloudsql' },
  { label: 'Google AlloyDB', value: 'gcp-alloydb' },
  { label: 'Azure Database', value: 'azure' },
  { label: 'Azure Managed Instance', value: 'azure-managed-instance' },
  { label: 'Azure CosmosDB', value: 'azure-cosmosdb' },
  { label: 'Docker', value: 'docker' },
  { label: 'Kubernetes', value: 'kubernetes' },
  { label: t('monitoring.database.postgresql.register.provider.other'), value: 'other' },
]);

const rules = computed<FormRules>(() => ({
  name: { required: true, message: t('monitoring.database.postgresql.register.rules.name'), trigger: 'blur' },
  host: { required: true, message: t('monitoring.database.postgresql.register.rules.host'), trigger: 'blur' },
  port: { required: true, type: 'number', message: t('monitoring.database.postgresql.register.rules.port'), trigger: ['blur', 'change'] },
  user: { required: true, message: t('monitoring.database.postgresql.register.rules.user'), trigger: 'blur' },
  password: { required: true, message: t('monitoring.database.postgresql.register.rules.password'), trigger: 'blur' },
  dbname: { required: true, message: t('monitoring.database.postgresql.register.rules.dbname'), trigger: 'blur' },
}));

async function handleSubmit() {
  try {
    await store.createInstance(formValue);
    message.success(t('monitoring.database.postgresql.register.registerSuccess'));
    show.value = false;
    emit('created');
  } catch (err: any) {
    message.error(err.message ?? t('monitoring.database.postgresql.register.registerFailed'));
  }
}

async function testConnection() {
  testingConnection.value = true;
  try {
    // Create instance first, then test
    const instance = await store.createInstance(formValue);
    const result = await store.testConnection(instance.id);
    if (result.success) {
      message.success(t('monitoring.database.postgresql.register.connectionSuccess', { latency: result.latencyMs, version: result.version }));
    } else {
      message.error(t('monitoring.database.postgresql.register.connectionFailed'));
    }
  } catch (err: any) {
    message.error(err.message ?? t('monitoring.database.postgresql.register.connectionTestFailed'));
  } finally {
    testingConnection.value = false;
  }
}

function handleClose() {
  show.value = false;
  emit('close');
}
</script>

<template>
  <n-modal
    :show="show"
    preset="card"
    :title="t('monitoring.database.postgresql.register.title')"
    :style="{ maxWidth: '860px', width: '95vw' }"
    @update:show="(v: boolean) => !v && handleClose()"
  >
    <TfoForm
      :model="formValue"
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
            :label="t('monitoring.database.shared.name')"
            path="name"
          >
            <TfoTextInput
              v-model:value="formValue.name"
              placeholder="production-primary"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.postgresql.register.displayName')"
            path="displayName"
          >
            <TfoTextInput
              v-model:value="formValue.displayName"
              placeholder="Production PostgreSQL Primary"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.host')"
            path="host"
          >
            <TfoTextInput
              v-model:value="formValue.host"
              placeholder="pg-prod-primary.internal"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.port')"
            path="port"
          >
            <TfoInputNumber
              v-model:value="formValue.port"
              :min="1"
              :max="65535"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.username')"
            path="user"
          >
            <TfoTextInput
              v-model:value="formValue.user"
              placeholder="monitor"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.password')"
            path="password"
          >
            <TfoTextInput
              v-model:value="formValue.password"
              type="password"
              show-password-on="click"
              :placeholder="t('monitoring.database.shared.password')"
            />
          </TfoFormItem>
        </template>

        <template #details>
          <TfoFormItem
            :label="t('monitoring.database.shared.database')"
            path="dbname"
          >
            <TfoTextInput
              v-model:value="formValue.dbname"
              placeholder="postgres"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.sslMode')"
            path="sslmode"
          >
            <TfoSelect
              v-model:value="formValue.sslmode"
              :options="sslOptions"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.provider')"
            path="provider"
          >
            <TfoSelect
              v-model:value="formValue.provider"
              :options="providerOptions"
            />
          </TfoFormItem>
          <TfoFormItem
            :label="t('monitoring.database.shared.region')"
            path="region"
          >
            <TfoTextInput
              v-model:value="formValue.region"
              placeholder="us-east-1"
            />
          </TfoFormItem>
        </template>
      </TfoVerticalTabs>
    </TfoForm>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          :loading="testingConnection"
          @click="testConnection"
        >
          <template #icon>
            <TfoIcon icon="carbon:connection-signal" />
          </template>
          {{ t('monitoring.database.postgresql.register.testConnection') }}
        </NButton>
        <NButton
          type="primary"
          ghost
          @click="handleClose"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </NButton>
        <NButton
          type="primary"
          :loading="store.submitting"
          @click="handleSubmit"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ t('monitoring.database.postgresql.register.register') }}
        </NButton>
      </div>
    </template>
  </n-modal>
</template>
