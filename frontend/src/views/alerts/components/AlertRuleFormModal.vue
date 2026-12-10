<script setup lang="ts">
// AlertRuleFormModal — vertical-tab alert rule editor.
// Uses the standard TfoVerticalTabs platform component for the left rail +
// boxed panel layout. TfoVerticalTabs/TfoIcon are globally registered.
// Form-field styling lives in platform globals + _alerts-form-modal.scss.
import { ref, computed, watch, nextTick, h } from "vue";
import { useI18n } from "vue-i18n";
import { Icon } from "@iconify/vue";
import type { SelectOption } from "naive-ui";
import { NModal, NForm } from "naive-ui";
import TfoCodeInput from "@/platform/components/inputs/TfoCodeInput.vue";
import { TfoSelect, TfoButton } from "@/platform";
import { getChannelIcon } from "@/utils";
import { useAlertsStore } from "@/store";
import type { AlertRule, AlertSeverity, AlertCondition } from "@/types";

interface Props {
  show: boolean;
  rule?: AlertRule | null;
  initialQuery?: string;
  initialName?: string;
  initialDescription?: string;
  /** Optional source identity (graph + fingerprint) shown read-only. */
  sourceInfo?: { graphId?: string; fingerprint?: string } | null;
}
const props = withDefaults(defineProps<Props>(), {
  rule: null,
  initialQuery: "",
  initialName: "",
  initialDescription: "",
  sourceInfo: null,
});

const emit = defineEmits<{
  "update:show": [value: boolean];
  saved: [];
  save: [payload: {
    name: string; query: string; condition: AlertCondition; severity: AlertSeverity;
    duration: string; description?: string; useDefaultChannels: boolean; channelIds?: string[];
    priority?: string; caption?: string;
    policy?: { name: string; description?: string; runbookUrl?: string };
    impactedResources?: string[];
    tags?: Array<{ key: string; value: string; category?: string }>;
  }];
}>();

const store = useAlertsStore();
const { t } = useI18n();

type TabId = "basic" | "query" | "condition" | "metadata" | "settings";
const activeTab = ref<TabId>("basic");

const formTabs = computed<Array<{ key: TabId; label: string; icon: string }>>(() => [
  { key: "basic",     label: t("alerts.form.tabs.basic"),     icon: "carbon:document" },
  { key: "query",     label: t("alerts.form.tabs.query"),     icon: "carbon:code" },
  { key: "condition", label: t("alerts.form.tabs.condition"), icon: "carbon:chart-line" },
  { key: "metadata",  label: t("alerts.form.tabs.metadata"),  icon: "carbon:tag" },
  { key: "settings",  label: t("alerts.form.tabs.settings"),  icon: "carbon:settings-adjust" },
]);

const tabDescriptions = computed<Record<TabId, string>>(() => ({
  basic:     t("alerts.form.tabs.basicDesc"),
  query:     t("alerts.form.tabs.queryDesc"),
  condition: t("alerts.form.tabs.conditionDesc"),
  metadata:  t("alerts.form.tabs.metadataDesc"),
  settings:  t("alerts.form.tabs.settingsDesc"),
}));

const form = ref({
  name: "",
  query: "",
  operator: "gt" as AlertCondition["operator"],
  threshold: 0,
  duration: "5m",
  severity: "warning" as AlertSeverity,
  description: "",
  useDefaultChannels: true,
  channelIds: [] as string[],
  // Comprehensive metadata
  priority: "" as string,
  caption: "",
  policyName: "",
  policyDescription: "",
  policyRunbookUrl: "",
  impactedResourcesText: "",
  tagsText: "",
});

const nameError  = computed(() => (!form.value.name.trim()  ? t("alerts.form.errors.nameRequired")  : ""));
const queryError = computed(() => (!form.value.query.trim() ? t("alerts.form.errors.queryRequired") : ""));
const isValid    = computed(() => !nameError.value && !queryError.value);

const tabErrors = computed<Partial<Record<TabId, boolean>>>(() => ({
  basic: !!nameError.value,
  query: !!queryError.value,
}));

const channelOptions = computed(() =>
  store.notificationChannels.map((c) => ({
    label:    c.enabled
      ? `${c.name} (${(c.type || "unknown").toUpperCase()})`
      : `${c.name} (${(c.type || "unknown").toUpperCase()}) — ${t("alerts.form.disabledSuffix")}`,
    value:    c.id,
    icon:     getChannelIcon(c.type),
    disabled: !c.enabled,
  })),
);

function renderChannelLabel(option: SelectOption & { icon?: string }) {
  return h("div", { style: "display:flex;align-items:center;gap:8px" }, [
    option.icon ? h(Icon, { icon: option.icon, width: 16, height: 16 }) : null,
    h("span", null, option.label as string),
  ]);
}

const operatorOptions = computed(() => [
  { label: t("alerts.form.operators.gt"),  value: "gt"  },
  { label: t("alerts.form.operators.gte"), value: "gte" },
  { label: t("alerts.form.operators.lt"),  value: "lt"  },
  { label: t("alerts.form.operators.lte"), value: "lte" },
  { label: t("alerts.form.operators.eq"),  value: "eq"  },
  { label: t("alerts.form.operators.neq"), value: "neq" },
]);
const severityOptions = computed(() => [
  { label: t("alerts.severity.critical"), value: "critical" },
  { label: t("alerts.severity.warning"),  value: "warning"  },
  { label: t("alerts.severity.info"),     value: "info"     },
]);
const priorityOptions = computed(() => [
  { label: t("alerts.form.priority.auto"),          value: ""  },
  { label: t("alerts.form.priority.p1"),            value: "P1" },
  { label: t("alerts.form.priority.p2"),            value: "P2" },
  { label: t("alerts.form.priority.p3"),            value: "P3" },
  { label: t("alerts.form.priority.p4"),            value: "P4" },
  { label: t("alerts.form.priority.p5"),            value: "P5" },
]);
const durationOptions = computed(() => [
  { label: t("alerts.form.durations.min1"),  value: "1m"  },
  { label: t("alerts.form.durations.min5"),  value: "5m"  },
  { label: t("alerts.form.durations.min10"), value: "10m" },
  { label: t("alerts.form.durations.min15"), value: "15m" },
  { label: t("alerts.form.durations.min30"), value: "30m" },
  { label: t("alerts.form.durations.hour1"), value: "1h"  },
]);

const OP_SYMBOL: Record<string, string> = {
  gt: ">", gte: ">=", lt: "<", lte: "<=", eq: "==", neq: "!=",
};

const conditionPreview = computed(() =>
  t("alerts.form.conditionPreview", {
    op: OP_SYMBOL[form.value.operator],
    threshold: form.value.threshold,
    duration: form.value.duration,
  }),
);

watch(
  () => props.show,
  async (visible) => {
    if (!visible) return;
    await nextTick();
    activeTab.value = "basic";
    if (props.rule) {
      const ruleTags = (props.rule as any).tags as Array<{ key: string; value: string; category?: string }> | undefined;
      form.value = {
        name:               props.rule.name || "",
        query:              props.rule.query || "",
        operator:           props.rule.condition?.operator || "gt",
        threshold:          props.rule.condition?.threshold || 0,
        duration:           props.rule.duration || "5m",
        severity:           props.rule.severity || "warning",
        description:        props.rule.description || "",
        useDefaultChannels: props.rule.useDefaultChannels !== false,
        channelIds:         props.rule.channelIds || [],
        priority:           (props.rule as any).priority || "",
        caption:            (props.rule as any).caption || "",
        policyName:         (props.rule as any).policy?.name || "",
        policyDescription:  (props.rule as any).policy?.description || "",
        policyRunbookUrl:   (props.rule as any).policy?.runbookUrl || "",
        impactedResourcesText: (((props.rule as any).impactedResources as string[]) || []).join(", "),
        tagsText:           (ruleTags || []).map((tg) => `${tg.key}=${tg.value}`).join(", "),
      };
    } else {
      form.value = {
        name:               props.initialName || "",
        query:              props.initialQuery || "",
        operator:           "gt",
        threshold:          0,
        duration:           "5m",
        severity:           "warning",
        description:        props.initialDescription || "",
        useDefaultChannels: true,
        channelIds:         [],
        priority:           "",
        caption:            "",
        policyName:         "",
        policyDescription:  "",
        policyRunbookUrl:   "",
        impactedResourcesText: "",
        tagsText:           "",
      };
    }
  },
  // `immediate` is REQUIRED: the modal is lazy-mounted with `show` already true
  // (mounted on first alarm click), so a non-immediate watcher would miss that
  // initial true→ the form would never initialize and the query/name pre-fill
  // (e.g. the graph's default query) would be lost.
  { flush: "post", immediate: true },
);

function close() {
  emit("update:show", false);
}

function parseImpactedResources(text: string): string[] {
  return text
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is string => Boolean(s));
}

function parseTags(text: string): Array<{ key: string; value: string; category?: string }> {
  return text
    .split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const idx = pair.indexOf("=");
      if (idx === -1) return { key: pair, value: "" };
      return { key: pair.slice(0, idx).trim(), value: pair.slice(idx + 1).trim() };
    })
    .filter((tg) => tg.key && tg.value);
}

function saveRule() {
  if (!isValid.value) return;
  const impactedResources = parseImpactedResources(form.value.impactedResourcesText);
  const tags = parseTags(form.value.tagsText);
  const policy =
    form.value.policyName.trim() || form.value.policyDescription.trim() || form.value.policyRunbookUrl.trim()
      ? {
          name: form.value.policyName.trim(),
          description: form.value.policyDescription.trim() || undefined,
          runbookUrl: form.value.policyRunbookUrl.trim() || undefined,
        }
      : undefined;
  emit("save", {
    name:               form.value.name.trim(),
    query:              form.value.query.trim(),
    condition:          { operator: form.value.operator, threshold: form.value.threshold },
    severity:           form.value.severity,
    duration:           form.value.duration,
    description:        form.value.description?.trim() || undefined,
    useDefaultChannels: form.value.useDefaultChannels,
    channelIds:         form.value.useDefaultChannels ? undefined : form.value.channelIds,
    priority:           form.value.priority || undefined,
    caption:            form.value.caption.trim() || undefined,
    policy,
    impactedResources:  impactedResources.length ? impactedResources : undefined,
    tags:               tags.length ? tags : undefined,
  });
  emit("saved");
  close();
}

function toggleChannel(id: string) {
  const idx = form.value.channelIds.indexOf(id);
  form.value.channelIds = idx === -1
    ? [...form.value.channelIds, id]
    : form.value.channelIds.filter((c) => c !== id);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="rule ? t('alerts.form.editTitle') : t('alerts.form.createTitle')"
    :style="{ maxWidth: '860px', width: '95vw' }"
    :mask-closable="false"
    @update:show="(val) => emit('update:show', val)"
  >
    <NForm label-placement="top">
      <div
        v-if="sourceInfo && (sourceInfo.graphId || sourceInfo.fingerprint)"
        class="alert-rule-source"
      >
        <Icon icon="carbon:fingerprint-recognition" :width="15" />
        <span class="alert-rule-source__label">{{ t("alerts.form.source.label") }}</span>
        <span
          v-if="sourceInfo.graphId"
          class="alert-rule-source__chip"
        >{{ t("alerts.form.source.graph") }}: {{ sourceInfo.graphId }}</span>
        <span
          v-if="sourceInfo.fingerprint"
          class="alert-rule-source__chip alert-rule-source__chip--fp"
        >{{ sourceInfo.fingerprint }}</span>
      </div>
      <TfoVerticalTabs
        v-model="activeTab"
        :tabs="formTabs"
        :descriptions="tabDescriptions"
        boxed
      >
        <!-- Per-rail-item validation error dot (status dot slot) -->
        <template #rail-item-extra="{ tab }">
          <span
            v-if="tabErrors[tab.key as TabId]"
            class="alert-rule-tab__err-dot"
            :aria-label="t('alerts.form.hasErrorsAria')"
          />
        </template>

        <!-- Basic Info -->
        <template #basic>
          <section class="alert-rule-form">
            <h4 class="alert-rule-form__heading">
              <TfoIcon
                icon="carbon:document"
                :size="16"
              />
              {{ t('alerts.form.basicHeading') }}
            </h4>

            <div
              class="tfo-field"
              :class="{ 'has-error': nameError }"
            >
              <label for="alert-name">
                {{ t('alerts.form.ruleName') }} <span
                  class="tfo-field-required"
                  aria-hidden="true"
                >*</span>
              </label>
              <div class="tfo-input-wrap has-icon-left">
                <TfoIcon
                  icon="carbon:rule"
                  :size="14"
                  class="leading-icon"
                />
                <input
                  id="alert-name"
                  v-model="form.name"
                  type="text"
                  class="tfo-input"
                  :placeholder="t('alerts.form.ruleNamePlaceholder')"
                  autocomplete="off"
                />
              </div>
              <span
                v-if="nameError"
                class="tfo-field-error"
              >{{ nameError }}</span>
            </div>

            <div class="tfo-field">
              <label for="alert-description">
                {{ t('alerts.form.description') }} <span class="help">{{ t('alerts.form.optional') }}</span>
              </label>
              <textarea
                id="alert-description"
                v-model="form.description"
                class="tfo-textarea"
                :placeholder="t('alerts.form.descriptionPlaceholder')"
                rows="4"
              />
            </div>
          </section>
        </template>

        <!-- Query -->
        <template #query>
          <section class="alert-rule-form">
            <h4 class="alert-rule-form__heading">
              <TfoIcon
                icon="carbon:code"
                :size="16"
              />
              {{ t('alerts.form.queryHeading') }}
            </h4>

            <div
              class="tfo-field"
              :class="{ 'has-error': queryError }"
            >
              <label for="alert-query">
                {{ t('alerts.form.queryLabel') }} <span
                  class="tfo-field-required"
                  aria-hidden="true"
                >*</span>
              </label>
              <TfoCodeInput
                id="alert-query"
                v-model="form.query"
                placeholder="e.g. logs{level=&quot;error&quot;, service=&quot;api&quot;}"
                :rows="8"
                :has-error="!!queryError"
              />
              <span
                v-if="queryError"
                class="tfo-field-error"
              >{{ queryError }}</span>
              <span class="help">
                Use TFQL: <code>logs{level="error"}</code> or standard PromQL expressions.
              </span>
            </div>
          </section>
        </template>

        <!-- Condition -->
        <template #condition>
          <section class="alert-rule-form">
            <h4 class="alert-rule-form__heading">
              <TfoIcon
                icon="carbon:chart-line"
                :size="16"
              />
              {{ t('alerts.form.conditionHeading') }}
            </h4>

            <div class="grid grid--2">
              <div class="tfo-field">
                <label for="alert-operator">{{ t('alerts.form.operator') }}</label>
                <TfoSelect
                  id="alert-operator"
                  v-model:value="form.operator"
                  :options="operatorOptions"
                />
              </div>

              <div class="tfo-field">
                <label for="alert-threshold">{{ t('alerts.form.threshold') }}</label>
                <div class="tfo-input-wrap has-icon-left">
                  <TfoIcon
                    icon="carbon:meter"
                    :size="14"
                    class="leading-icon"
                  />
                  <input
                    id="alert-threshold"
                    v-model.number="form.threshold"
                    type="number"
                    min="0"
                    class="tfo-input"
                    placeholder="0"
                  />
                </div>
              </div>

              <div class="tfo-field">
                <label for="alert-duration">{{ t('alerts.form.forDuration') }}</label>
                <TfoSelect
                  id="alert-duration"
                  v-model:value="form.duration"
                  :options="durationOptions"
                />
              </div>
            </div>

            <div class="alert-condition-preview">
              <TfoIcon
                icon="carbon:information"
                :size="14"
              />
              <span>{{ conditionPreview }}</span>
            </div>
          </section>
        </template>

        <!-- Comprehensive Metadata -->
        <template #metadata>
          <section class="alert-rule-form">
            <h4 class="alert-rule-form__heading">
              <TfoIcon
                icon="carbon:tag"
                :size="16"
              />
              {{ t('alerts.form.metadataHeading') }}
            </h4>

            <div class="tfo-field">
              <label for="alert-priority">{{ t('alerts.form.priority.label') }}</label>
              <TfoSelect
                id="alert-priority"
                v-model:value="form.priority"
                :options="priorityOptions"
              />
              <p class="tfo-field__hint">
                {{ t('alerts.form.priority.hint') }}
              </p>
            </div>

            <div class="tfo-field">
              <label for="alert-caption">{{ t('alerts.form.caption') }}</label>
              <div class="tfo-input-wrap">
                <input
                  id="alert-caption"
                  v-model="form.caption"
                  type="text"
                  class="tfo-input"
                  :placeholder="t('alerts.form.captionPlaceholder')"
                  maxlength="500"
                />
              </div>
            </div>

            <div class="alert-modal-divider">
              <span>{{ t('alerts.form.policySection') }}</span>
            </div>

            <div class="tfo-field">
              <label for="alert-policy-name">{{ t('alerts.form.policyName') }}</label>
              <div class="tfo-input-wrap">
                <input
                  id="alert-policy-name"
                  v-model="form.policyName"
                  type="text"
                  class="tfo-input"
                  :placeholder="t('alerts.form.policyNamePlaceholder')"
                  maxlength="255"
                />
              </div>
            </div>

            <div class="tfo-field">
              <label for="alert-policy-desc">{{ t('alerts.form.policyDescription') }}</label>
              <div class="tfo-input-wrap">
                <textarea
                  id="alert-policy-desc"
                  v-model="form.policyDescription"
                  class="tfo-textarea"
                  rows="2"
                  maxlength="2000"
                />
              </div>
            </div>

            <div class="tfo-field">
              <label for="alert-policy-runbook">{{ t('alerts.form.policyRunbook') }}</label>
              <div class="tfo-input-wrap has-icon-left">
                <TfoIcon
                  icon="carbon:link"
                  :size="14"
                  class="leading-icon"
                />
                <input
                  id="alert-policy-runbook"
                  v-model="form.policyRunbookUrl"
                  type="url"
                  class="tfo-input"
                  style="padding-left: 34px"
                  placeholder="https://runbooks.example.com/..."
                />
              </div>
            </div>

            <div class="alert-modal-divider">
              <span>{{ t('alerts.form.contextSection') }}</span>
            </div>

            <div class="tfo-field">
              <label for="alert-impacted">{{ t('alerts.form.impactedResources') }}</label>
              <div class="tfo-input-wrap">
                <input
                  id="alert-impacted"
                  v-model="form.impactedResourcesText"
                  type="text"
                  class="tfo-input"
                  :placeholder="t('alerts.form.impactedPlaceholder')"
                />
              </div>
              <p class="tfo-field__hint">
                {{ t('alerts.form.impactedHint') }}
              </p>
            </div>

            <div class="tfo-field">
              <label for="alert-tags">{{ t('alerts.form.tags') }}</label>
              <div class="tfo-input-wrap">
                <input
                  id="alert-tags"
                  v-model="form.tagsText"
                  type="text"
                  class="tfo-input"
                  :placeholder="t('alerts.form.tagsPlaceholder')"
                />
              </div>
              <p class="tfo-field__hint">
                {{ t('alerts.form.tagsHint') }}
              </p>
            </div>
          </section>
        </template>

        <!-- Settings -->
        <template #settings>
          <section class="alert-rule-form">
            <h4 class="alert-rule-form__heading">
              <TfoIcon
                icon="carbon:settings-adjust"
                :size="16"
              />
              {{ t('alerts.form.settingsHeading') }}
            </h4>

            <div class="tfo-field">
              <label for="alert-severity">{{ t('alerts.form.severity') }}</label>
              <TfoSelect
                id="alert-severity"
                v-model:value="form.severity"
                :options="severityOptions"
              />
            </div>

            <div class="alert-modal-divider">
              <span>{{ t('alerts.form.notificationChannels') }}</span>
            </div>

            <label class="tfo-toggle-row">
              <input
                v-model="form.useDefaultChannels"
                type="checkbox"
                class="tfo-toggle-row__check"
              />
              <span class="tfo-toggle-row__label">{{ t('alerts.form.useDefaults') }}</span>
            </label>

            <template v-if="!form.useDefaultChannels">
              <div
                v-if="channelOptions.length > 0"
                class="tfo-field"
                style="margin-top: 8px"
              >
                <label>{{ t('alerts.form.selectChannels') }}</label>
                <div class="alert-channel-list">
                  <label
                    v-for="opt in channelOptions"
                    :key="opt.value"
                    class="alert-channel-item"
                    :class="{ 'is-disabled': opt.disabled }"
                  >
                    <input
                      type="checkbox"
                      :checked="form.channelIds.includes(opt.value)"
                      :disabled="opt.disabled"
                      @change="toggleChannel(opt.value)"
                    />
                    <TfoIcon
                      :icon="opt.icon || 'carbon:notification'"
                      :size="14"
                    />
                    <span>{{ opt.label }}</span>
                  </label>
                </div>
              </div>
              <div
                v-else
                class="alert-condition-preview alert-condition-preview--warning"
                style="margin-top: 8px"
              >
                <TfoIcon
                  icon="carbon:warning"
                  :size="14"
                />
                <span>
                  {{ t('alerts.form.noChannelsPre') }}
                  <strong>{{ t('alerts.form.channelsPath') }}</strong>{{ t('alerts.form.noChannelsPost') }}
                </span>
              </div>
            </template>
          </section>
        </template>
      </TfoVerticalTabs>
    </NForm>

    <template #footer>
      <div class="tfo-modal-footer">
        <TfoButton
          variant="ghost"
          @click="close"
        >
          <template #icon-left>
            <TfoIcon
              icon="carbon:close"
              :size="14"
            />
          </template>
          {{ t('common.cancel') }}
        </TfoButton>
        <TfoButton
          variant="primary"
          :disabled="!isValid"
          @click="saveRule"
        >
          <template #icon-left>
            <TfoIcon
              icon="carbon:save"
              :size="14"
            />
          </template>
          {{ rule ? t('common.saveChanges') : t('alerts.form.createRule') }}
        </TfoButton>
      </div>
    </template>
  </NModal>
</template>
