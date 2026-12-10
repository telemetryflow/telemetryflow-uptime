<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { useMessage, type FormRules, type SelectOption } from 'naive-ui'
import {
  TfoPageHeader, TfoIcon, TfoButton, TfoCard, TfoSectionCard,
  TfoForm, TfoFormItem, TfoTextInput, TfoInputNumber, TfoSelect,
  TfoDivider, TfoKeyValueGrid, type KeyValueItem,
} from '@/platform'
import {
  registerNetworkDevice,
  updateNetworkDevice,
  getNetworkInventoryDevice,
  testDeviceReachability,
} from '@/api/network-inventory'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const message = useMessage()

const editId = computed(() => (route.query.edit as string) || '')
const isEdit = computed(() => Boolean(editId.value))

const formRef = ref<InstanceType<typeof TfoForm> | null>(null)
const currentStep = ref(0)
const submitting = ref(false)
const testing = ref(false)
const testResult = ref<{ reachable: boolean; latencyMs?: number } | null>(null)

const form = reactive({
  name: '',
  displayName: '',
  type: '',
  vendor: '',
  model: '',
  serialNumber: '',
  firmwareVersion: '',
  ipAddress: '',
  managementIp: '',
  hostname: '',
  connectionProtocol: '',
  port: null as number | null,
  site: '',
  location: '',
  rack: '',
  environment: '',
  provider: '',
  region: '',
  tags: [] as { key: string; value: string }[],
})

const IP_PATTERN = /^(\d{1,3}\.){3}\d{1,3}$/

const rules = computed<FormRules>(() => ({
  name: [{ required: true, message: t('network.inventory.add.validation.nameRequired'), trigger: ['blur', 'input'] }],
  type: [{ required: true, message: t('network.inventory.add.validation.typeRequired'), trigger: ['blur', 'change'] }],
  vendor: [{ required: true, message: t('network.inventory.add.validation.vendorRequired'), trigger: ['blur', 'change'] }],
  ipAddress: [
    { required: true, message: t('network.inventory.add.validation.ipRequired'), trigger: ['blur', 'input'] },
    { validator: (_r, v: string) => !v || IP_PATTERN.test(v), message: t('network.inventory.add.validation.ipInvalid'), trigger: 'blur' },
  ],
  connectionProtocol: [{ required: true, message: t('network.inventory.add.validation.protocolRequired'), trigger: ['blur', 'change'] }],
}))

// Fields validated per wizard step — Next is gated on the current step only.
const STEP_FIELDS: string[][] = [
  ['name', 'type', 'vendor'],
  ['ipAddress', 'connectionProtocol'],
  [],
  [],
]

const deviceTypeOptions = computed<SelectOption[]>(() => [
  { label: t('network.inventory.add.deviceType.router'), value: 'router' },
  { label: t('network.inventory.add.deviceType.switch'), value: 'switch' },
  { label: t('network.inventory.add.deviceType.firewall'), value: 'firewall' },
  { label: t('network.inventory.add.deviceType.accessPoint'), value: 'access-point' },
  { label: t('network.inventory.add.deviceType.loadBalancer'), value: 'load-balancer' },
  { label: t('network.inventory.add.deviceType.wlc'), value: 'wlc' },
  { label: t('network.inventory.add.deviceType.idsIps'), value: 'ids-ips' },
  { label: t('network.inventory.add.deviceType.vpnGateway'), value: 'vpn-gateway' },
  { label: t('network.inventory.add.deviceType.proxy'), value: 'proxy' },
  { label: t('network.inventory.add.deviceType.networkTap'), value: 'network-tap' },
  { label: t('network.inventory.add.deviceType.otGateway'), value: 'ot-gateway' },
  { label: t('network.inventory.add.deviceType.other'), value: 'other' },
])

const typeLabels = computed(() => Object.fromEntries(deviceTypeOptions.value.map(o => [String(o.value), String(o.label)])))

const vendorOptions: SelectOption[] = [
  { label: 'Cisco', value: 'Cisco' },
  { label: 'Juniper', value: 'Juniper' },
  { label: 'Arista', value: 'Arista' },
  { label: 'Palo Alto', value: 'Palo Alto' },
  { label: 'Fortinet', value: 'Fortinet' },
  { label: 'F5', value: 'F5' },
  { label: 'HPE / Aruba', value: 'HPE' },
  { label: 'Dell', value: 'Dell' },
  { label: 'Ubiquiti', value: 'Ubiquiti' },
  { label: 'Mikrotik', value: 'Mikrotik' },
  { label: t('network.inventory.add.vendor.other'), value: 'Other' },
]

const protocolOptions: SelectOption[] = [
  { label: 'SNMP v2c', value: 'snmp-v2c' },
  { label: 'SNMP v3', value: 'snmp-v3' },
  { label: 'NETCONF', value: 'netconf' },
  { label: 'RESTCONF', value: 'restconf' },
  { label: 'SSH', value: 'ssh' },
  { label: 'REST API', value: 'api' },
  { label: 'Agent', value: 'agent' },
  { label: 'ICMP', value: 'icmp' },
]

const environmentOptions = computed<SelectOption[]>(() => [
  { label: t('network.inventory.add.environment.production'), value: 'production' },
  { label: t('network.inventory.add.environment.staging'), value: 'staging' },
  { label: t('network.inventory.add.environment.development'), value: 'development' },
  { label: t('network.inventory.add.environment.dr'), value: 'dr' },
])

const providerOptions = computed<SelectOption[]>(() => [
  { label: t('network.inventory.add.provider.selfHosted'), value: 'self-hosted' },
  { label: t('network.inventory.add.provider.aws'), value: 'aws' },
  { label: t('network.inventory.add.provider.azure'), value: 'azure' },
  { label: t('network.inventory.add.provider.gcp'), value: 'gcp' },
  { label: t('network.inventory.add.provider.onPremises'), value: 'on-premises' },
])

const steps = computed(() => [
  t('network.inventory.add.steps.basicInfo'),
  t('network.inventory.add.steps.networkConnection'),
  t('network.inventory.add.steps.locationEnvironment'),
  t('network.inventory.add.steps.tagsReview'),
])

// Review summary shown on the final step before submit.
const reviewItems = computed<KeyValueItem[]>(() => {
  const items: KeyValueItem[] = [
    { label: t('network.inventory.add.fields.deviceName'), value: form.name || '—', icon: 'carbon:identification' },
    { label: t('network.inventory.add.fields.deviceType'), value: typeLabels.value[form.type] ?? form.type ?? '—', icon: 'carbon:category' },
    { label: t('network.inventory.add.fields.vendor'), value: form.vendor || '—', icon: 'carbon:enterprise' },
    { label: t('network.inventory.add.fields.model'), value: form.model || '—', icon: 'carbon:box' },
    { label: t('network.inventory.add.fields.ipAddress'), value: form.ipAddress || '—', icon: 'carbon:ip-network', mono: true },
    {
      label: t('network.inventory.add.fields.connectionProtocol'),
      value: form.connectionProtocol
        ? `${form.connectionProtocol}${form.port ? `:${form.port}` : ''}`
        : '—',
      icon: 'carbon:network-3',
      mono: true,
    },
    { label: t('network.inventory.add.fields.site'), value: form.site || '—', icon: 'carbon:location' },
    { label: t('network.inventory.add.fields.environment'), value: form.environment || '—', icon: 'carbon:cloud' },
  ]
  if (form.provider) items.push({ label: t('network.inventory.add.fields.provider'), value: form.provider, icon: 'carbon:cloud' })
  if (form.region) items.push({ label: t('network.inventory.add.fields.region'), value: form.region, icon: 'carbon:globe' })
  items.push({
    label: t('network.inventory.detail.tags'),
    value: form.tags.filter(tag => tag.key).length,
    icon: 'carbon:tag',
  })
  return items
})

function addTag() {
  form.tags.push({ key: '', value: '' })
}

function removeTag(idx: number) {
  form.tags.splice(idx, 1)
}

async function validateStep(): Promise<boolean> {
  const fields = STEP_FIELDS[currentStep.value]
  if (!fields.length) return true
  try {
    await formRef.value?.validate(undefined, (rule) => fields.includes(String(rule?.key ?? '')))
    return true
  } catch {
    return false
  }
}

async function handleNext() {
  if (await validateStep()) currentStep.value++
}

async function handleTestReachability() {
  if (!form.ipAddress || !IP_PATTERN.test(form.ipAddress)) {
    message.warning(t('network.inventory.add.validation.ipFirst'))
    return
  }
  testing.value = true
  testResult.value = null
  try {
    const res = await testDeviceReachability(editId.value || 'preview')
    testResult.value = res
    if (res.reachable) message.success(t('network.inventory.messages.reachable', { n: res.latencyMs }))
    else message.error(t('network.inventory.messages.notReachable'))
  } finally {
    testing.value = false
  }
}

async function handleSubmit() {
  if (!(await validateStep())) return
  submitting.value = true
  try {
    const payload = {
      ...form,
      port: form.port ?? undefined,
      tags: form.tags.filter(tag => tag.key),
    }
    if (isEdit.value) {
      await updateNetworkDevice(editId.value, payload)
      message.success(t('network.inventory.messages.updated'))
    } else {
      await registerNetworkDevice(payload)
      message.success(t('network.inventory.messages.registered'))
    }
    router.push('/network/inventory')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  if (!isEdit.value) return
  const device = await getNetworkInventoryDevice(editId.value)
  Object.assign(form, {
    name: device.name,
    displayName: device.displayName ?? '',
    type: device.type,
    vendor: device.vendor,
    model: device.model ?? '',
    serialNumber: device.serialNumber ?? '',
    firmwareVersion: device.firmwareVersion ?? '',
    ipAddress: device.ipAddress,
    managementIp: device.managementIp ?? '',
    hostname: device.hostname ?? '',
    connectionProtocol: device.connectionProtocol,
    port: device.port ?? null,
    site: device.site ?? '',
    location: device.location ?? '',
    rack: device.rack ?? '',
    environment: device.environment ?? '',
    provider: device.provider ?? '',
    region: device.region ?? '',
    tags: [...(device.tags ?? [])],
  })
})
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="isEdit ? t('network.inventory.add.editTitle') : t('network.inventory.add.registerTitle')"
      :subtitle="isEdit ? t('network.inventory.add.editSubtitle') : t('network.inventory.add.registerSubtitle')"
      icon="carbon:add-alt"
    >
      <template #actions>
        <TfoButton
          variant="secondary"
          @click="router.push('/network/inventory')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('common.back') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoCard class="net-add">
      <!-- Theme-aware wizard stepper (reusable TFO component). -->
      <TfoStepper
        v-model:current="currentStep"
        :steps="steps"
        :aria-label="t('network.inventory.add.stepsAria')"
      />

      <TfoDivider />

      <TfoForm
        ref="formRef"
        label-placement="top"
        :model="form"
        :rules="rules"
      >
        <!-- Step 0: Basic Info -->
        <TfoSectionCard
          v-if="currentStep === 0"
          :title="t('network.inventory.add.steps.basicInfo')"
          :subtitle="t('network.inventory.add.sections.basicInfoHint')"
          icon="carbon:identification"
        >
          <div class="grid grid--2">
            <TfoFormItem
              :label="t('network.inventory.add.fields.deviceName')"
              path="name"
              required
            >
              <TfoTextInput
                v-model:value="form.name"
                :placeholder="t('network.inventory.add.placeholders.deviceName')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.displayName')">
              <TfoTextInput
                v-model:value="form.displayName"
                :placeholder="t('network.inventory.add.placeholders.displayName')"
              />
            </TfoFormItem>
            <TfoFormItem
              :label="t('network.inventory.add.fields.deviceType')"
              path="type"
              required
            >
              <TfoSelect
                v-model:value="form.type"
                :options="deviceTypeOptions"
                :placeholder="t('network.inventory.add.placeholders.selectType')"
              />
            </TfoFormItem>
            <TfoFormItem
              :label="t('network.inventory.add.fields.vendor')"
              path="vendor"
              required
            >
              <TfoSelect
                v-model:value="form.vendor"
                :options="vendorOptions"
                :placeholder="t('network.inventory.add.placeholders.selectVendor')"
                filterable
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.model')">
              <TfoTextInput
                v-model:value="form.model"
                :placeholder="t('network.inventory.add.placeholders.model')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.serialNumber')">
              <TfoTextInput
                v-model:value="form.serialNumber"
                :placeholder="t('network.inventory.add.placeholders.serialNumber')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.firmwareVersion')">
              <TfoTextInput
                v-model:value="form.firmwareVersion"
                :placeholder="t('network.inventory.add.placeholders.firmwareVersion')"
              />
            </TfoFormItem>
          </div>
        </TfoSectionCard>

        <!-- Step 1: Network & Connection -->
        <TfoSectionCard
          v-if="currentStep === 1"
          :title="t('network.inventory.add.steps.networkConnection')"
          :subtitle="t('network.inventory.add.sections.networkHint')"
          icon="carbon:network-3"
        >
          <div class="grid grid--2">
            <TfoFormItem
              :label="t('network.inventory.add.fields.ipAddress')"
              path="ipAddress"
              required
            >
              <TfoTextInput
                v-model:value="form.ipAddress"
                :placeholder="t('network.inventory.add.placeholders.ipAddress')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.managementIp')">
              <TfoTextInput
                v-model:value="form.managementIp"
                :placeholder="t('network.inventory.add.placeholders.managementIp')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.hostname')">
              <TfoTextInput
                v-model:value="form.hostname"
                :placeholder="t('network.inventory.add.placeholders.hostname')"
              />
            </TfoFormItem>
            <TfoFormItem
              :label="t('network.inventory.add.fields.connectionProtocol')"
              path="connectionProtocol"
              required
            >
              <TfoSelect
                v-model:value="form.connectionProtocol"
                :options="protocolOptions"
                :placeholder="t('network.inventory.add.placeholders.selectProtocol')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.port')">
              <TfoInputNumber
                v-model:value="form.port"
                :placeholder="t('network.inventory.add.placeholders.port')"
                :min="1"
                :max="65535"
              />
            </TfoFormItem>
          </div>

          <div class="net-add__test">
            <TfoButton
              variant="secondary"
              :disabled="testing"
              @click="handleTestReachability"
            >
              <template #icon-left>
                <TfoIcon
                  :icon="testing ? 'carbon:renew' : 'carbon:wifi'"
                  :class="{ 'is-spinning': testing }"
                />
              </template>
              {{ t('network.inventory.actions.testReachability') }}
            </TfoButton>
            <span
              v-if="testResult"
              class="net-add__test-result"
              :class="testResult.reachable ? 'is-ok' : 'is-fail'"
            >
              <TfoIcon
                :icon="testResult.reachable ? 'carbon:checkmark-filled' : 'carbon:error-filled'"
                :size="16"
              />
              {{ testResult.reachable ? t('network.inventory.messages.reachable', { n: testResult.latencyMs }) : t('network.inventory.messages.notReachable') }}
            </span>
          </div>
        </TfoSectionCard>

        <!-- Step 2: Location & Environment -->
        <TfoSectionCard
          v-if="currentStep === 2"
          :title="t('network.inventory.add.steps.locationEnvironment')"
          :subtitle="t('network.inventory.add.sections.locationHint')"
          icon="carbon:location"
        >
          <div class="grid grid--2">
            <TfoFormItem :label="t('network.inventory.add.fields.site')">
              <TfoTextInput
                v-model:value="form.site"
                :placeholder="t('network.inventory.add.placeholders.site')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.location')">
              <TfoTextInput
                v-model:value="form.location"
                :placeholder="t('network.inventory.add.placeholders.location')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.rack')">
              <TfoTextInput
                v-model:value="form.rack"
                :placeholder="t('network.inventory.add.placeholders.rack')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.environment')">
              <TfoSelect
                v-model:value="form.environment"
                :options="environmentOptions"
                :placeholder="t('network.inventory.add.placeholders.selectEnvironment')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.provider')">
              <TfoSelect
                v-model:value="form.provider"
                :options="providerOptions"
                :placeholder="t('network.inventory.add.placeholders.selectProvider')"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('network.inventory.add.fields.region')">
              <TfoTextInput
                v-model:value="form.region"
                :placeholder="t('network.inventory.add.placeholders.region')"
              />
            </TfoFormItem>
          </div>
        </TfoSectionCard>

        <!-- Step 3: Tags & Review -->
        <TfoSectionCard
          v-if="currentStep === 3"
          :title="t('network.inventory.add.steps.tagsReview')"
          :subtitle="t('network.inventory.add.sections.tagsHint')"
          icon="carbon:tag-edit"
        >
          <div class="net-add__tags">
            <div
              v-for="(tag, idx) in form.tags"
              :key="idx"
              class="net-add__tag-row"
            >
              <TfoTextInput
                v-model:value="tag.key"
                :placeholder="t('network.inventory.add.placeholders.tagKey')"
              />
              <span class="net-add__tag-sep">=</span>
              <TfoTextInput
                v-model:value="tag.value"
                :placeholder="t('network.inventory.add.placeholders.tagValue')"
              />
              <TfoButton
                variant="ghost"
                size="sm"
                icon-only
                :aria-label="t('network.inventory.add.actions.removeTag')"
                @click="removeTag(idx)"
              >
                <template #icon-left>
                  <TfoIcon
                    icon="carbon:trash-can"
                    :size="16"
                  />
                </template>
              </TfoButton>
            </div>
            <TfoButton
              variant="secondary"
              @click="addTag"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:add" />
              </template>
              {{ t('network.inventory.add.actions.addTag') }}
            </TfoButton>
          </div>

          <TfoDivider>{{ t('network.inventory.add.review.title') }}</TfoDivider>

          <TfoKeyValueGrid
            :items="reviewItems"
            :columns="3"
          />
        </TfoSectionCard>
      </TfoForm>

      <div class="net-add__footer">
        <TfoButton
          variant="secondary"
          :disabled="currentStep === 0"
          @click="currentStep--"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('common.back') }}
        </TfoButton>
        <div class="net-add__footer-next">
          <TfoButton
            v-if="currentStep < steps.length - 1"
            variant="primary"
            @click="handleNext"
          >
            <template #icon-right>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
            {{ t('network.inventory.add.actions.next') }}
          </TfoButton>
          <TfoButton
            v-else
            variant="primary"
            :disabled="submitting"
            @click="handleSubmit"
          >
            <template #icon-left>
              <TfoIcon
                :icon="submitting ? 'carbon:renew' : 'carbon:checkmark'"
                :class="{ 'is-spinning': submitting }"
              />
            </template>
            {{ isEdit ? t('common.saveChanges') : t('network.inventory.actions.registerDevice') }}
          </TfoButton>
        </div>
      </div>
    </TfoCard>
  </div>
</template>

<style scoped src="@/platform/styles/components/_net-inventory-add.scss"></style>
