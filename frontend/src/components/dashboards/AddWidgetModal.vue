<script setup lang="ts">
/**
 * AddWidgetModal — the Customize Dashboard "Add Widget" flow. Two modes:
 *   • Create   — pick a chart type (icon grid), title, and Series Queries.
 *   • Import   — search the graph registry by Widget Properties ID / title and
 *                prefill a widget from the real GraphDefinition (no fabrication).
 * All-TFO components + i18n; emits an `add` payload consumed by the builder store.
 */
import { useI18n } from "vue-i18n";
import TfoModal from "@/platform/components/overlays/TfoModal.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoSelect from "@/platform/components/inputs/TfoSelect.vue";
import TfoTextInput from "@/platform/components/inputs/TfoTextInput.vue";
import TfoSegmentedControl from "@/platform/components/inputs/TfoSegmentedControl.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import WidgetQueryEditor from "./WidgetQueryEditor.vue";
import type { Widget, WidgetType, WidgetQuery } from "@/types/dashboard";
import { DEFAULT_WIDGET_SIZES } from "@/types/dashboard";
import { GRAPH_REGISTRY, getGraphById } from "@/constants/graph-registry";
import {
  CHART_TYPE_OPTIONS,
  graphDefinitionToWidget,
  hasExecutableQuery,
} from "@/utils/dashboard-widget";

const { t } = useI18n();

const show = defineModel<boolean>("show", { default: false });

const emit = defineEmits<{ add: [widget: Omit<Widget, "id">] }>();

type Mode = "create" | "import";
const mode = ref<Mode>("create");

// ── Create mode state ──────────────────────────────────────────────────────
const chartType = ref<WidgetType>("timeseries");
const title = ref("");
const queries = ref<WidgetQuery[]>([
  { type: "metric", query: "", dialect: "tfql", enabled: true },
]);

// ── Import mode state ──────────────────────────────────────────────────────
const importId = ref<string | null>(null);

const chartTypeOptions = computed(() =>
  CHART_TYPE_OPTIONS.map((o) => ({
    value: o.value,
    label: t(o.labelKey),
    description: t(o.descriptionKey),
    icon: o.icon,
  })),
);

const modeOptions = computed(() => [
  {
    value: "create",
    label: t("dashboards.addWidget.modeCreate"),
    icon: "carbon:add-alt",
  },
  {
    value: "import",
    label: t("dashboards.addWidget.modeImport"),
    icon: "carbon:download",
  },
]);

// Registry options for the searchable import picker (id + title + module),
// sorted by widget ID (graphId is fixed-width "XXX1####", so localeCompare
// orders by module prefix then number). Copy first — never mutate the registry.
const registryOptions = computed(() =>
  [...GRAPH_REGISTRY]
    .sort((a, b) => a.graphId.localeCompare(b.graphId))
    .map((g) => ({
      label: `${g.graphId} — ${g.title}`,
      value: g.graphId,
      module: g.module,
    })),
);

const importedDef = computed(() =>
  importId.value ? getGraphById(importId.value) : undefined,
);

// A registry graph only renders series on a dashboard when it has an executable
// query; page-API-backed graphs (dialect:"none") will show the empty state.
const importPortable = computed(() =>
  importedDef.value ? hasExecutableQuery(importedDef.value) : true,
);

const canSubmit = computed(() => {
  if (mode.value === "import") return !!importedDef.value;
  return title.value.trim().length > 0;
});

function resetState() {
  mode.value = "create";
  chartType.value = "timeseries";
  title.value = "";
  queries.value = [{ type: "metric", query: "", dialect: "tfql", enabled: true }];
  importId.value = null;
}

function close() {
  show.value = false;
}

function submit() {
  if (!canSubmit.value) return;

  if (mode.value === "import" && importedDef.value) {
    emit("add", graphDefinitionToWidget(importedDef.value));
  } else {
    emit("add", {
      type: chartType.value,
      position: { ...DEFAULT_WIDGET_SIZES[chartType.value] },
      queries: queries.value.filter((q) => q.query.trim().length > 0),
      options: { title: title.value.trim() },
    });
  }

  close();
  resetState();
}

// Reset the form each time the modal is opened fresh.
watch(show, (open) => {
  if (open) resetState();
});
</script>

<template>
  <TfoModal
    :show="show"
    preset="card"
    :title="t('dashboards.actions.addWidget')"
    :width="640"
    @update:show="(v: boolean) => (show = v)"
  >
    <div class="add-widget">
      <TfoSegmentedControl
        v-model="mode"
        :options="modeOptions"
        size="small"
      />

      <!-- ── Create mode ──────────────────────────────────────────── -->
      <template v-if="mode === 'create'">
        <div class="add-widget__section-label">
          {{ t("dashboards.addWidget.chooseType") }}
        </div>
        <div class="widget-type-grid">
          <button
            v-for="wt in chartTypeOptions"
            :key="wt.value"
            type="button"
            class="widget-type-option"
            :class="{ selected: chartType === wt.value }"
            @click="chartType = wt.value"
          >
            <TfoIcon
              :icon="wt.icon"
              class="option-icon"
            />
            <span class="option-label">{{ wt.label }}</span>
            <span class="option-description">{{ wt.description }}</span>
          </button>
        </div>

        <div class="add-widget__field">
          <label class="add-widget__label">{{ t("dashboards.widgetForm.title") }}</label>
          <TfoTextInput
            v-model:value="title"
            :placeholder="t('dashboards.widgetForm.titlePlaceholder')"
          />
        </div>

        <div class="add-widget__field">
          <label class="add-widget__label">{{ t("dashboards.queryEditor.title") }}</label>
          <WidgetQueryEditor v-model:queries="queries" />
        </div>
      </template>

      <!-- ── Import mode ──────────────────────────────────────────── -->
      <template v-else>
        <div class="add-widget__section-label">
          {{ t("dashboards.addWidget.importHint") }}
        </div>
        <TfoSelect
          v-model:value="importId"
          :options="registryOptions"
          filterable
          clearable
          :placeholder="t('dashboards.addWidget.importPlaceholder')"
        />

        <div
          v-if="importedDef"
          class="import-preview"
        >
          <div class="import-preview__head">
            <TfoIcon
              icon="carbon:chart-line"
              class="import-preview__icon"
            />
            <div>
              <div class="import-preview__title">{{ importedDef.title }}</div>
              <div class="import-preview__meta">
                {{ importedDef.graphId }} · {{ importedDef.module }} ·
                {{ importedDef.chartType }} · {{ importedDef.unit || "—" }}
              </div>
            </div>
          </div>
          <p class="import-preview__desc">{{ importedDef.description }}</p>
          <div class="import-preview__queries">
            {{ t("dashboards.addWidget.seriesCount", { n: importedDef.defaultQueries.length }) }}
          </div>
          <div
            v-if="!importPortable"
            class="import-notfound"
          >
            <TfoIcon icon="carbon:warning-alt" />
            {{ t("dashboards.addWidget.noPortableQuery") }}
          </div>
        </div>

        <div
          v-else-if="importId"
          class="import-notfound"
        >
          <TfoIcon icon="carbon:warning" />
          {{ t("dashboards.addWidget.notFound", { id: importId }) }}
        </div>
      </template>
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
          :disabled="!canSubmit"
          @click="submit"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t("dashboards.actions.addWidget") }}
        </TfoButton>
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/components/dashboards/add-widget-modal.scss"></style>
