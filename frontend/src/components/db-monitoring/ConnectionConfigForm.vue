<script setup lang="ts">
import { computed } from "vue";
import { NForm, useMessage } from "naive-ui";
import {
  TfoFormItem,
  TfoInput,
  TfoInputNumber,
  TfoSelect,
} from "@/platform";

const props = defineProps<{
  dbType: string;
  modelValue: Record<string, unknown>;
  disabled?: boolean;
  editing?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: Record<string, unknown>];
}>();

const message = useMessage();

const form = computed({
  get: () => props.modelValue,
  set: (val) => emit("update:modelValue", val),
});

function updateField(field: string, value: unknown) {
  emit("update:modelValue", { ...props.modelValue, [field]: value });
}

const PG_SSL_MODES = [
  { label: "Disable", value: "disable" },
  { label: "Allow", value: "allow" },
  { label: "Prefer", value: "prefer" },
  { label: "Require", value: "require" },
  { label: "Verify CA", value: "verify-ca" },
  { label: "Verify Full", value: "verify-full" },
];

const MYSQL_SSL_MODES = [
  { label: "Disabled", value: "disabled" },
  { label: "Preferred", value: "preferred" },
  { label: "Required", value: "required" },
  { label: "Verify CA", value: "verify_ca" },
  { label: "Verify Identity", value: "verify_identity" },
];

const MONGODB_SSL_MODES = [
  { label: "Disabled", value: "disabled" },
  { label: "Allow", value: "allow" },
  { label: "Prefer", value: "prefer" },
  { label: "Require", value: "require" },
  { label: "Verify CA", value: "verify-ca" },
  { label: "Verify Full", value: "verify-full" },
];

const CLICKHOUSE_SSL_MODES = [
  { label: "Disabled", value: "disabled" },
  { label: "Require", value: "require" },
  { label: "Verify CA", value: "verify-ca" },
  { label: "Verify Full", value: "verify-full" },
];

const MSSQL_SSL_MODES = [
  { label: "Disabled", value: "disabled" },
  { label: "Require", value: "require" },
  { label: "Strict", value: "strict" },
];

const PG_TYPES = ["postgresql", "aurora-postgresql", "cockroachdb", "timescaledb"];
const MYSQL_TYPES = ["mysql", "mariadb", "percona", "rds-mysql", "rds-mariadb", "aurora-mysql"];
const MONGO_TYPES = ["mongodb", "mongodb-atlas"];
const NO_SSL_TYPES = ["dynamodb", "sqlite3"];

const sslModeOptions = computed(() => {
  if (PG_TYPES.includes(props.dbType)) return PG_SSL_MODES;
  if (MYSQL_TYPES.includes(props.dbType)) return MYSQL_SSL_MODES;
  if (MONGO_TYPES.includes(props.dbType)) return MONGODB_SSL_MODES;
  if (props.dbType === "clickhouse") return CLICKHOUSE_SSL_MODES;
  if (props.dbType === "mssql") return MSSQL_SSL_MODES;
  return PG_SSL_MODES;
});

const showSslMode = computed(() => !NO_SSL_TYPES.includes(props.dbType));

const authMechanismOptions = [
  { label: "SCRAM-SHA-256", value: "SCRAM-SHA-256" },
  { label: "SCRAM-SHA-1", value: "SCRAM-SHA-1" },
  { label: "MongoDB-CR", value: "MONGODB-CR" },
  { label: "X.509", value: "MONGODB-X509" },
];

const mssqlAuthOptions = [
  { label: "SQL Authentication", value: "sql" },
  { label: "NTLM", value: "ntlm" },
  { label: "Kerberos", value: "kerberos" },
];

const showPassword = computed(() => {
  return !props.disabled || props.editing;
});
</script>

<template>
  <NForm
    label-placement="left"
    label-width="140"
  >
    <TfoFormItem
      v-if="dbType === 'sqlite3'"
      label="File Path"
    >
      <TfoInput
        :model-value="modelValue.filePath as string"
        :disabled="disabled"
        placeholder="/path/to/database.db"
        @update:model-value="(v: string) => updateField('filePath', v)"
      />
    </TfoFormItem>

    <template v-else>
      <TfoFormItem label="Host">
        <TfoInput
          :model-value="modelValue.host as string"
          :disabled="disabled"
          placeholder="hostname or IP"
          @update:model-value="(v: string) => updateField('host', v)"
        />
      </TfoFormItem>
      <TfoFormItem label="Port">
        <TfoInputNumber
          :value="modelValue.port as number"
          :disabled="disabled"
          :min="0"
          :max="65535"
          @update:value="(v: number | null) => updateField('port', v)"
        />
      </TfoFormItem>
      <TfoFormItem label="Database">
        <TfoInput
          :model-value="modelValue.databaseName as string"
          :disabled="disabled"
          placeholder="Optional"
          @update:model-value="(v: string) => updateField('databaseName', v)"
        />
      </TfoFormItem>
    </template>

    <template v-if="!['dynamodb', 'sqlite3'].includes(dbType)">
      <TfoFormItem label="Username">
        <TfoInput
          :model-value="modelValue.username as string"
          :disabled="disabled"
          @update:model-value="(v: string) => updateField('username', v)"
        />
      </TfoFormItem>
      <TfoFormItem label="Password">
        <TfoInput
          v-if="showPassword"
          :model-value="modelValue.password as string"
          :disabled="disabled"
          type="password"
          @update:model-value="(v: string) => updateField('password', v)"
        />
        <TfoInput
          v-else
          model-value="***"
          disabled
          type="password"
        />
      </TfoFormItem>
    </template>

    <TfoFormItem
      v-if="showSslMode"
      label="SSL Mode"
    >
      <TfoSelect
        :value="(modelValue.sslMode as string) || sslModeOptions[0]?.value"
        :disabled="disabled"
        :options="sslModeOptions"
        @update:value="(v: string) => updateField('sslMode', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="['mongodb', 'mongodb-atlas'].includes(dbType)"
      label="Auth Mechanism"
    >
      <TfoSelect
        :value="modelValue.authMechanism as string"
        :disabled="disabled"
        :options="authMechanismOptions"
        @update:value="(v: string) => updateField('authMechanism', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="dbType === 'mssql'"
      label="Auth Type"
    >
      <TfoSelect
        :value="modelValue.authType as string"
        :disabled="disabled"
        :options="mssqlAuthOptions"
        @update:value="(v: string) => updateField('authType', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="
        [
          'dynamodb',
          'rds-mysql',
          'rds-mariadb',
          'aurora-mysql',
          'aurora-postgresql',
        ].includes(dbType)
      "
      label="Access Key ID"
    >
      <TfoInput
        :model-value="modelValue.accessKeyId as string"
        :disabled="disabled"
        @update:model-value="(v: string) => updateField('accessKeyId', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="
        [
          'dynamodb',
          'rds-mysql',
          'rds-mariadb',
          'aurora-mysql',
          'aurora-postgresql',
        ].includes(dbType)
      "
      label="Secret Access Key"
    >
      <TfoInput
        :model-value="modelValue.secretAccessKey as string"
        :disabled="disabled"
        type="password"
        @update:model-value="(v: string) => updateField('secretAccessKey', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="['dynamodb'].includes(dbType)"
      label="Region"
    >
      <TfoInput
        :model-value="modelValue.region as string"
        :disabled="disabled"
        placeholder="us-east-1"
        @update:model-value="(v: string) => updateField('region', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="dbType === 'mongodb-atlas'"
      label="API Public Key"
    >
      <TfoInput
        :model-value="modelValue.apiPublicKey as string"
        :disabled="disabled"
        @update:model-value="(v: string) => updateField('apiPublicKey', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="dbType === 'mongodb-atlas'"
      label="API Private Key"
    >
      <TfoInput
        :model-value="modelValue.apiPrivateKey as string"
        :disabled="disabled"
        type="password"
        @update:model-value="(v: string) => updateField('apiPrivateKey', v)"
      />
    </TfoFormItem>

    <TfoFormItem
      v-if="
        [
          'rds-mysql',
          'rds-mariadb',
          'aurora-mysql',
          'aurora-postgresql',
        ].includes(dbType)
      "
      label="Role ARN"
    >
      <TfoInput
        :model-value="modelValue.roleArn as string"
        :disabled="disabled"
        placeholder="arn:aws:iam::..."
        @update:model-value="(v: string) => updateField('roleArn', v)"
      />
    </TfoFormItem>
  </NForm>
</template>
