<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import { alertingApi } from "@/api/alerting";
import { computeAlertFingerprint } from "@/utils/alert-fingerprint";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoSelect from "@/platform/components/inputs/TfoSelect.vue";
import TfoTextInput from "@/platform/components/inputs/TfoTextInput.vue";
import TfoInputNumber from "@/platform/components/inputs/TfoInputNumber.vue";
import TfoSwitch from "@/platform/components/inputs/TfoSwitch.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import WidgetQueryEditor from "./WidgetQueryEditor.vue";
import AlertRuleFormModal from "@/views/alerts/components/AlertRuleFormModal.vue";
import type { Widget, WidgetType, WidgetQuery } from "@/types";
import { CHART_TYPE_OPTIONS } from "@/utils/dashboard-widget";

interface Props {
  widget: Widget | null;
  show: boolean;
}

interface Emits {
  (e: "update:show", value: boolean): void;
  (e: "update:widget", widget: Widget): void;
  (e: "close"): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const { t } = useI18n();

const localWidget = ref<Widget | null>(null);

watch(
  () => props.widget,
  (newWidget) => {
    if (newWidget) {
      localWidget.value = JSON.parse(JSON.stringify(newWidget));
    }
  },
  { immediate: true },
);

const widgetTypeOptions = computed(() =>
  CHART_TYPE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);

const queriesModel = computed<WidgetQuery[]>({
  get: () => localWidget.value?.queries ?? [],
  set: (val) => {
    if (localWidget.value) localWidget.value.queries = val;
  },
});

// ── Create Alert integration ────────────────────────────────────────────────
const showAlertModal = ref(false);
const alertInitialQuery = computed(
  () => localWidget.value?.queries?.[0]?.query ?? "",
);
const canCreateAlert = computed(
  () => alertInitialQuery.value.trim().length > 0,
);

function openCreateAlert() {
  if (!canCreateAlert.value) return;
  showAlertModal.value = true;
}

const message = useMessage();

// Persist the alert rule from the widget (the modal only EMITS the payload —
// the parent owns persistence). Mirrors useGraphAlert.saveRuleFromForm so the
// widget query/threshold/condition are stored with a graph fingerprint, not
// dropped.
async function handleSaveAlert(payload: {
  name: string;
  query: string;
  condition: { operator: string; threshold: number };
  severity: string;
  duration: string;
  description?: string;
  useDefaultChannels: boolean;
  channelIds?: string[];
  priority?: string;
  caption?: string;
  policy?: { name: string; description?: string; runbookUrl?: string };
  impactedResources?: string[];
  tags?: Array<{ key: string; value: string; category?: string }>;
}): Promise<void> {
  const w = localWidget.value;
  if (!w) return;
  const queryLanguage =
    w.queries?.[0]?.dialect === "promql" ? "promql" : "tfql";
  const graphId = w.options.widgetId ?? w.id;
  const fingerprint = computeAlertFingerprint({
    graphId,
    queryLanguage,
    queryString: payload.query,
    operator: payload.condition.operator,
    threshold: payload.condition.threshold,
    duration: payload.duration,
  });
  const channelIds = payload.useDefaultChannels ? [] : (payload.channelIds ?? []);
  try {
    const created = await alertingApi.createRule({
      name: payload.name || w.options.title || "Alert",
      description: payload.description,
      severity: payload.severity,
      conditions: [
        {
          metric: graphId,
          aggregation: "avg",
          operator: payload.condition.operator,
          threshold: payload.condition.threshold,
          duration: payload.duration,
        },
      ],
      queryLanguage,
      queryString: payload.query || undefined,
      forDuration: payload.duration,
      notificationChannels: channelIds.map((id) => ({
        channelId: id,
        sendOnResolve: true,
      })),
      labels: { graphId, fingerprint },
      priority: payload.priority,
      caption: payload.caption,
      policy: payload.policy,
      impactedResources: payload.impactedResources,
      tags: payload.tags,
    });
    if (created) {
      message.success(t("dashboards.properties.alertCreated"));
      showAlertModal.value = false;
    } else {
      message.error(t("dashboards.properties.alertCreateFailed"));
    }
  } catch {
    message.error(t("dashboards.properties.alertCreateFailed"));
  }
}

function handleSave() {
  if (localWidget.value) {
    emit("update:widget", localWidget.value);
    emit("close");
  }
}

function handleClose() {
  emit("update:show", false);
  emit("close");
}
</script>

<template>
  <n-drawer
    :show="show"
    :width="440"
    placement="right"
    @update:show="emit('update:show', $event)"
  >
    <n-drawer-content
      :title="t('dashboards.properties.title')"
      closable
    >
      <template #header>
        <div class="wpp-header">
          <TfoIcon
            icon="carbon:settings"
            class="wpp-header__icon"
          />
          <span>{{ t("dashboards.properties.title") }}</span>
        </div>
      </template>

      <div
        v-if="localWidget"
        class="wpp-body"
      >
        <n-collapse :default-expanded-names="['general', 'queries']">
          <!-- General -->
          <n-collapse-item
            :title="t('dashboards.properties.general')"
            name="general"
          >
            <div class="wpp-field">
              <label class="wpp-label">{{ t("dashboards.widgetForm.title") }}</label>
              <TfoTextInput
                v-model:value="localWidget.options.title"
                :placeholder="t('dashboards.widgetForm.titlePlaceholder')"
              />
            </div>

            <div class="wpp-field">
              <label class="wpp-label">{{ t("dashboards.properties.chartType") }}</label>
              <TfoSelect
                v-model:value="localWidget.type"
                :options="widgetTypeOptions"
                :placeholder="t('dashboards.properties.chartTypePlaceholder')"
                @update:value="(v: WidgetType) => (localWidget!.type = v)"
              />
            </div>

            <div class="wpp-field">
              <label class="wpp-label">{{ t("dashboards.properties.description") }}</label>
              <TfoTextInput
                v-model:value="localWidget.options.description"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 4 }"
                :placeholder="t('dashboards.properties.descriptionPlaceholder')"
              />
            </div>
          </n-collapse-item>

          <!-- Series Queries -->
          <n-collapse-item
            :title="t('dashboards.queryEditor.title')"
            name="queries"
          >
            <WidgetQueryEditor v-model:queries="queriesModel" />

            <TfoButton
              variant="info"
              size="sm"
              class="wpp-alert-btn"
              :disabled="!canCreateAlert"
              @click="openCreateAlert"
            >
              <template #icon>
                <TfoIcon icon="carbon:warning-alt" />
              </template>
              {{ t("dashboards.properties.createAlert") }}
            </TfoButton>
          </n-collapse-item>

          <!-- Display Options -->
          <n-collapse-item
            :title="t('dashboards.properties.display')"
            name="display"
          >
            <div class="wpp-field">
              <label class="wpp-label">{{ t("dashboards.properties.unit") }}</label>
              <TfoTextInput
                v-model:value="localWidget.options.unit"
                :placeholder="t('dashboards.properties.unitPlaceholder')"
              />
            </div>

            <div
              v-if="localWidget.type === 'timeseries'"
              class="wpp-field wpp-field--row"
            >
              <label class="wpp-label">{{ t("dashboards.properties.showLegend") }}</label>
              <TfoSwitch v-model:value="localWidget.options.legend" />
            </div>
          </n-collapse-item>

          <!-- Position & Size -->
          <n-collapse-item
            :title="t('dashboards.properties.position')"
            name="position"
          >
            <div class="wpp-grid">
              <div class="wpp-field">
                <label class="wpp-label">{{ t("dashboards.properties.width") }}</label>
                <TfoInputNumber
                  v-model:value="localWidget.position.w"
                  :min="1"
                  :max="12"
                />
              </div>
              <div class="wpp-field">
                <label class="wpp-label">{{ t("dashboards.properties.height") }}</label>
                <TfoInputNumber
                  v-model:value="localWidget.position.h"
                  :min="1"
                  :max="12"
                />
              </div>
            </div>
          </n-collapse-item>
        </n-collapse>
      </div>

      <template #footer>
        <div class="tfo-modal-footer">
          <TfoButton
            variant="ghost"
            @click="handleClose"
          >
            {{ t("common.cancel") }}
          </TfoButton>
          <TfoButton
            variant="primary"
            @click="handleSave"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t("common.saveChanges") }}
          </TfoButton>
        </div>
      </template>
    </n-drawer-content>
  </n-drawer>

  <!-- Create Alert from this widget's first query -->
  <AlertRuleFormModal
    v-model:show="showAlertModal"
    :initial-query="alertInitialQuery"
    :initial-name="localWidget?.options.title ?? ''"
    :initial-description="localWidget?.options.description ?? ''"
    @save="handleSaveAlert"
  />
</template>

<style scoped lang="scss" src="@/styles/sfc/components/dashboards/widget-properties-panel.scss"></style>
