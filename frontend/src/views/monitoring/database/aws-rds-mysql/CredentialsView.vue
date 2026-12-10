<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoPageHeader, TfoIcon, TfoTableActionMenu, TfoModal, TfoForm, TfoFormItem, TfoSelect, TfoTextInput } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import {
  NTag, NSpace, NButton, NModal,
  NForm, NFormItem, NInput, NSelect, NInputGroup, useMessage,
} from 'naive-ui';
import { useDbAwsRdsMysqlStore } from '@/store/db-monitoring-aws-rds-mysql';
import { dbMonitoringAwsRdsMysqlApi } from '@/api/db-monitoring-aws-rds-mysql';
import type { DataTableColumns } from 'naive-ui';
import type { AwsCredential } from '@/types/db-monitoring-aws-rds-mysql';
import { timeCell } from '@/platform';

const { t } = useI18n();
const message = useMessage();
const store = useDbAwsRdsMysqlStore();

const showModal = ref(false);
const editingId = ref<string | null>(null);
const form = ref({
  name: '',
  credentialType: 'access_key' as 'access_key' | 'role_assumption',
  accessKeyId: '',
  secretAccessKey: '',
  roleArn: '',
  externalId: '',
  region: 'us-east-1',
});

const columns = computed<DataTableColumns<AwsCredential>>(() => [
  { title: t('monitoring.database.shared.name'), subtitle: t('monitoring.database.mysql.sub.credName'), key: 'name', minWidth: 220 },
  { title: t('monitoring.database.shared.type'), subtitle: t('monitoring.database.mysql.sub.credType'), key: 'credentialType', width: 130,
    render: (row) => h(NTag, { type: row.credentialType === 'access_key' ? 'info' : 'warning', size: 'small' }, () => row.credentialType === 'access_key' ? t('monitoring.database.awsRdsMysql.credType.accessKey') : t('monitoring.database.awsRdsMysql.credType.roleAssumption')) },
  { title: t('monitoring.database.awsRdsMysql.col.accessKeyRoleArn'), subtitle: t('monitoring.database.mysql.sub.accessKeyRoleArn'), key: 'accessKeyId', width: 200, ellipsis: { tooltip: true },
    render: (row) => row.credentialType === 'access_key' ? (row.accessKeyId || '--') : (row.roleArn || '--') },
  { title: t('monitoring.database.shared.region'), subtitle: t('monitoring.database.mysql.sub.region'), key: 'region', width: 120 },
  { title: t('monitoring.database.awsRdsMysql.col.valid'), subtitle: t('monitoring.database.mysql.sub.valid'), key: 'isValid', width: 120,
    render: (row) => h(NTag, { type: row.isValid ? 'success' : 'error', size: 'small' }, () => row.isValid ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')) },
  { title: t('monitoring.database.awsRdsMysql.col.lastValidated'), subtitle: t('monitoring.database.mysql.sub.lastValidated'), key: 'lastValidatedAt', width: 180,
    render: (row) => row.lastValidatedAt ? timeCell(row.lastValidatedAt) : '--' },
  { title: t('monitoring.database.shared.action'), key: 'actions', align: 'center', width: 90, fixed: 'right',
    render: (row) => h(TfoTableActionMenu, {
      actions: [
        { key: 'validate', label: t('monitoring.database.shared.validate'), icon: 'carbon:checkmark-outline' },
        { key: 'edit', label: t('monitoring.database.shared.edit'), icon: 'carbon:edit' },
        { type: 'divider' },
        { key: 'delete', label: t('monitoring.database.shared.delete'), icon: 'carbon:trash-can', danger: true },
      ],
      onAction: (key: string) => handleRowAction(key, row),
    }),
  },
]);

function handleRowAction(key: string, row: AwsCredential) {
  if (key === 'validate') handleValidate(row.id);
  else if (key === 'edit') openEdit(row);
  else if (key === 'delete') handleDelete(row.id);
}

function openCreate() {
  editingId.value = null;
  form.value = { name: '', credentialType: 'access_key', accessKeyId: '', secretAccessKey: '', roleArn: '', externalId: '', region: 'us-east-1' };
  showModal.value = true;
}

function openEdit(cred: AwsCredential) {
  editingId.value = cred.id;
  form.value = { name: cred.name, credentialType: cred.credentialType, accessKeyId: cred.accessKeyId || '', secretAccessKey: '', roleArn: cred.roleArn || '', externalId: cred.externalId || '', region: cred.region };
  showModal.value = true;
}

async function handleSubmit() {
  try {
    if (editingId.value) {
      await dbMonitoringAwsRdsMysqlApi.updateCredential(editingId.value, form.value);
      message.success(t('monitoring.database.awsRdsMysql.msg.credentialUpdated'));
    } else {
      await dbMonitoringAwsRdsMysqlApi.createCredential(form.value);
      message.success(t('monitoring.database.awsRdsMysql.msg.credentialCreated'));
    }
    showModal.value = false;
    await store.loadCredentials();
  } catch (e: any) { message.error(e.message); }
}

async function handleValidate(id: string) {
  try {
    const result = await dbMonitoringAwsRdsMysqlApi.validateCredential(id);
    message.success(result.valid ? t('monitoring.database.awsRdsMysql.msg.credentialValid') : t('monitoring.database.awsRdsMysql.msg.credentialInvalid'));
    await store.loadCredentials();
  } catch (e: any) { message.error(e.message); }
}

async function handleDelete(id: string) {
  try {
    await dbMonitoringAwsRdsMysqlApi.deleteCredential(id);
    message.success(t('monitoring.database.awsRdsMysql.msg.credentialDeleted'));
    await store.loadCredentials();
  } catch (e: any) { message.error(e.message); }
}

onMounted(() => store.loadCredentials());
</script>

<template>
  <div class="aws-rds-mysql-credentials table-content">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsMysql.credsPage.title')"
      :subtitle="t('monitoring.database.awsRdsMysql.credsPage.subtitle')"
      icon="carbon:password"
    />

    <TfoCard :title="t('monitoring.database.awsRdsMysql.creds.title')">
      <template #actions>
        <n-button
          type="primary"
          @click="openCreate"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('monitoring.database.awsRdsMysql.creds.add') }}
        </n-button>
      </template>

      <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'aws-rds-mysql-credentials'"
        :scroll-x="1060"
        :columns="columns"
        :data="store.credentials"
        :loading="store.loading"
      />
    </TfoCard>

    <TfoModal
      v-model:show="showModal"
      :title="editingId ? t('monitoring.database.awsRdsMysql.creds.edit') : t('monitoring.database.awsRdsMysql.creds.add')"
      :width="500"
    >
      <TfoForm>
        <TfoFormItem :label="t('monitoring.database.shared.name')">
          <TfoTextInput
            v-model:value="form.name"
            :placeholder="t('monitoring.database.awsRdsMysql.creds.namePlaceholder')"
          />
        </TfoFormItem>
        <TfoFormItem :label="t('monitoring.database.shared.type')">
          <TfoSelect
            v-model:value="form.credentialType"
            :options="[{ label: t('monitoring.database.awsRdsMysql.credType.accessKey'), value: 'access_key' }, { label: t('monitoring.database.awsRdsMysql.credType.roleAssumption'), value: 'role_assumption' }]"
          />
        </TfoFormItem>
        <template v-if="form.credentialType === 'access_key'">
          <TfoFormItem :label="t('monitoring.database.awsRdsMysql.creds.accessKeyId')">
            <TfoTextInput
              v-model:value="form.accessKeyId"
              placeholder="AKIA..."
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.awsRdsMysql.creds.secretAccessKey')">
            <TfoTextInput
              v-model:value="form.secretAccessKey"
              type="password"
              show-password-on="click"
              :placeholder="t('monitoring.database.awsRdsMysql.creds.secretPlaceholder')"
            />
          </TfoFormItem>
        </template>
        <template v-else>
          <TfoFormItem :label="t('monitoring.database.awsRdsMysql.creds.roleArn')">
            <TfoTextInput
              v-model:value="form.roleArn"
              placeholder="arn:aws:iam::123456789012:role/..."
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.awsRdsMysql.creds.externalId')">
            <TfoTextInput
              v-model:value="form.externalId"
              :placeholder="t('monitoring.database.awsRdsMysql.creds.externalIdPlaceholder')"
            />
          </TfoFormItem>
        </template>
        <TfoFormItem :label="t('monitoring.database.shared.region')">
          <TfoTextInput
            v-model:value="form.region"
            placeholder="us-east-1"
          />
        </TfoFormItem>
      </TfoForm>
      <template #action>
        <n-space justify="end">
          <n-button @click="showModal = false">
            {{ t('common.cancel') }}
          </n-button>
          <n-button
            type="primary"
            @click="handleSubmit"
          >
            {{ editingId ? t('monitoring.database.shared.update') : t('monitoring.database.shared.create') }}
          </n-button>
        </n-space>
      </template>
    </TfoModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-mysql/CredentialsView.scss"></style>

