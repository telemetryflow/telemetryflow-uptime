<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoIcon, TfoTableActionMenu , TfoForm,TfoFormItem,TfoTextInput,TfoSelect} from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import {
  NButton,
  NCard,
  NTag,
  NSpace,
  NModal,
  NText,
  useMessage,
  useDialog,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useDbAwsRdsPostgresqlStore } from '@/store/db-monitoring-aws-rds-postgresql';
import type { AwsRdsPostgresqlCredential } from '@/types/db-monitoring-aws-rds-postgresql';
import { timeCell } from '@/platform';

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const store = useDbAwsRdsPostgresqlStore();

const showFormModal = ref(false);
const editingCredential = ref<AwsRdsPostgresqlCredential | null>(null);
const formRef = ref<any>(null);
const formValue = ref({
  name: '',
  credentialType: 'access_key' as 'access_key' | 'role_assumption',
  accessKeyId: '',
  secretAccessKey: '',
  roleArn: '',
  region: 'us-east-1',
});

const regionOptions = [
  { label: 'US East (N. Virginia)', value: 'us-east-1' },
  { label: 'US East (Ohio)', value: 'us-east-2' },
  { label: 'US West (Oregon)', value: 'us-west-2' },
  { label: 'EU (Ireland)', value: 'eu-west-1' },
  { label: 'EU (Frankfurt)', value: 'eu-central-1' },
  { label: 'AP (Singapore)', value: 'ap-southeast-3' },
  { label: 'AP (Tokyo)', value: 'ap-northeast-1' },
];

const credTypeOptions = computed(() => [
  { label: t('monitoring.database.shared.accessKey'), value: 'access_key' },
  { label: t('monitoring.database.shared.roleAssumption'), value: 'role_assumption' },
]);

const columns = computed<DataTableColumns<AwsRdsPostgresqlCredential>>(() => [
  {
    title: t('monitoring.database.shared.name'),
    subtitle: t('monitoring.database.postgresql.sub.credentialName'),
    key: 'name',
    minWidth: 220,
    sorter: true,
    render: (row) => h('span', { class: 'font-medium' }, row.name),
  },
  {
    title: t('monitoring.database.shared.type'),
    subtitle: t('monitoring.database.postgresql.sub.credentialType'),
    key: 'credentialType',
    width: 140,
    render: (row) => h(NTag, {
      type: row.credentialType === 'access_key' ? 'info' : 'warning',
      size: 'small',
      bordered: false,
    }, () => row.credentialType === 'access_key' ? t('monitoring.database.shared.accessKey') : t('monitoring.database.awsRdsPostgresql.roleArn')),
  },
  {
    title: t('monitoring.database.shared.region'),
    subtitle: t('monitoring.database.postgresql.sub.awsRegion'),
    key: 'region',
    width: 140,
  },
  {
    title: t('monitoring.database.awsRdsPostgresql.valid'),
    subtitle: t('monitoring.database.postgresql.sub.validationState'),
    key: 'isValid',
    width: 120,
    align: 'center',
    render: (row) => row.isValid
      ? h(NTag, { type: 'success', size: 'small' }, () => t('monitoring.database.shared.valid'))
      : h(NTag, { type: 'error', size: 'small' }, () => t('monitoring.database.shared.invalid')),
  },
  {
    title: t('monitoring.database.awsRdsPostgresql.lastValidated'),
    subtitle: t('monitoring.database.postgresql.sub.lastValidatedAt'),
    key: 'lastValidatedAt',
    width: 180,
    render: (row) => row.lastValidatedAt ? timeCell(row.lastValidatedAt) : '--',
  },
  {
    title: t('monitoring.database.shared.action'),
    key: 'actions',
    align: 'center',
    width: 90,
    fixed: 'right',
    render: (row) => h(TfoTableActionMenu, {
      actions: [
        { key: 'validate', label: t('monitoring.database.shared.validate'), icon: 'carbon:checkmark-outline' },
        { key: 'edit', label: t('monitoring.database.shared.edit'), icon: 'carbon:edit' },
        { type: 'divider' },
        { key: 'delete', label: t('monitoring.database.shared.delete'), icon: 'carbon:trash-can', danger: true },
      ],
      onAction: (key: string) => {
        switch (key) {
          case 'validate':
            handleValidate(row);
            break;
          case 'edit':
            handleEdit(row);
            break;
          case 'delete':
            handleDelete(row);
            break;
        }
      },
    }),
  },
]);

function handleEdit(cred: AwsRdsPostgresqlCredential) {
  editingCredential.value = cred;
  formValue.value = {
    name: cred.name,
    credentialType: cred.credentialType,
    accessKeyId: cred.accessKeyId ?? '',
    secretAccessKey: '',
    roleArn: cred.roleArn ?? '',
    region: cred.region,
  };
  showFormModal.value = true;
}

function handleCreate() {
  editingCredential.value = null;
  formValue.value = {
    name: '',
    credentialType: 'access_key',
    accessKeyId: '',
    secretAccessKey: '',
    roleArn: '',
    region: 'us-east-1',
  };
  showFormModal.value = true;
}

async function handleSave() {
  if (!formValue.value.name) {
    message.warning(t('monitoring.database.awsRdsPostgresql.nameRequired'));
    return;
  }
  try {
    if (editingCredential.value) {
      message.success(t('monitoring.database.awsRdsPostgresql.credentialUpdated'));
    } else {
      message.success(t('monitoring.database.awsRdsPostgresql.credentialCreated'));
    }
    showFormModal.value = false;
    await store.loadCredentials();
  } catch {
    message.error(t('monitoring.database.awsRdsPostgresql.saveCredentialFailed'));
  }
}

async function handleValidate(cred: AwsRdsPostgresqlCredential) {
  try {
    message.info(t('monitoring.database.awsRdsPostgresql.validatingCredential'));
    await store.loadCredentials();
    message.success(t('monitoring.database.awsRdsPostgresql.credentialValidated'));
  } catch {
    message.error(t('monitoring.database.awsRdsPostgresql.validationFailed'));
  }
}

function handleDelete(cred: AwsRdsPostgresqlCredential) {
  dialog.warning({
    title: t('monitoring.database.awsRdsPostgresql.deleteCredentialTitle'),
    content: t('monitoring.database.awsRdsPostgresql.deleteCredentialConfirm', { name: cred.name }),
    positiveText: t('monitoring.database.shared.delete'),
    onPositiveClick: async () => {
      message.success(t('monitoring.database.awsRdsPostgresql.credentialDeleted'));
      await store.loadCredentials();
    },
  });
}

function goToOverview() {
  router.push('/db-monitoring/aws-rds-postgresql');
}

onMounted(async () => {
  await store.loadCredentials();
});
</script>

<template>
  <div class="p-4 space-y-4 table-content">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsPostgresql.credsPage.title')"
      :subtitle="t('monitoring.database.awsRdsPostgresql.credsPage.subtitle')"
      icon="carbon:password"
    />

    <TfoCard size="small">
      <NSpace
        justify="space-between"
        align="center"
      >
        <NSpace
          align="center"
          :size="10"
        >
          <NButton
            quaternary
            @click="goToOverview"
          >
            <template #icon>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
          </NButton>
          <h2 class="text-lg font-semibold">
            {{ t('monitoring.database.awsRdsPostgresql.awsCredentials') }}
          </h2>
        </NSpace>
        <NButton
          type="primary"
          @click="handleCreate"
        >
          <template #icon>
            <TfoIcon icon="carbon:add-alt" />
          </template>
          {{ t('monitoring.database.awsRdsPostgresql.addCredential') }}
        </NButton>
      </NSpace>
    </TfoCard>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'aws-rds-postgresql-credentials-view'"
      :columns="columns"
      :data="store.credentials"
      :loading="store.loadingCredentials"
      :row-key="(row: AwsRdsPostgresqlCredential) => row.id"
      :scroll-x="890"
    />

    <!-- Credential Form Modal -->
    <NModal
      v-model:show="showFormModal"
      preset="dialog"
      :title="editingCredential ? t('monitoring.database.awsRdsPostgresql.editCredential') : t('monitoring.database.awsRdsPostgresql.addCredential')"
      :positive-text="t('monitoring.database.shared.save')"
      :negative-text="t('common.cancel')"
      @positive-click="handleSave"
    >
      <TfoForm
        ref="formRef"
        label-placement="left"
        label-width="140"
      >
        <TfoFormItem :label="t('monitoring.database.shared.name')">
          <TfoTextInput
            v-model:value="formValue.name"
            :placeholder="t('monitoring.database.awsRdsPostgresql.namePlaceholder')"
          />
        </TfoFormItem>
        <TfoFormItem :label="t('monitoring.database.shared.type')">
          <TfoSelect
            v-model:value="formValue.credentialType"
            :options="credTypeOptions"
          />
        </TfoFormItem>
        <template v-if="formValue.credentialType === 'access_key'">
          <TfoFormItem :label="t('monitoring.database.awsRdsPostgresql.accessKeyId')">
            <TfoTextInput
              v-model:value="formValue.accessKeyId"
              placeholder="***REDACTED-AWS-KEY***"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.awsRdsPostgresql.secretAccessKey')">
            <TfoTextInput
              v-model:value="formValue.secretAccessKey"
              type="password"
              show-password-on="click"
              :placeholder="t('monitoring.database.awsRdsPostgresql.secretKeyPlaceholder')"
            />
          </TfoFormItem>
        </template>
        <template v-else>
          <TfoFormItem :label="t('monitoring.database.awsRdsPostgresql.roleArn')">
            <TfoTextInput
              v-model:value="formValue.roleArn"
              placeholder="arn:aws:iam::123456789012:role/MyRole"
            />
          </TfoFormItem>
        </template>
        <TfoFormItem :label="t('monitoring.database.shared.region')">
          <TfoSelect
            v-model:value="formValue.region"
            :options="regionOptions"
          />
        </TfoFormItem>
      </TfoForm>
    </NModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-postgresql/CredentialsView.scss"></style>

