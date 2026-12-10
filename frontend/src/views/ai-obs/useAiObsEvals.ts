/**
 * useAiObsEvals — state/data for the AI-Observability Evals & Datasets surfaces
 * (Wave 5). Owns dataset/evaluation/result/annotation fetching, the selected
 * evaluation + its score distribution, and the registry stat cards
 * (LLM20020–LLM20027).
 */
import { computed, ref, onMounted, watch } from "vue";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import {
  aiObsEvalsApi,
  type Dataset,
  type Evaluation,
  type EvalResult,
  type EvalScoreAggregate,
  type Annotation,
} from "@/api/ai-obs-evals";

const EMPTY_DIST: EvalScoreAggregate = {
  totalScores: 0,
  meanScore: 0,
  passRate: 0,
  distribution: [],
};

export function useAiObsEvals() {
  const loading = ref(false);
  const datasets = ref<Dataset[]>([]);
  const evaluations = ref<Evaluation[]>([]);
  const results = ref<EvalResult[]>([]);
  const annotations = ref<Annotation[]>([]);
  const distribution = ref<EvalScoreAggregate>({ ...EMPTY_DIST });
  const selectedEvaluationId = ref<string>("");

  const selectedEvaluation = computed(() =>
    evaluations.value.find((e) => e.id === selectedEvaluationId.value),
  );

  const datasetExampleTotal = computed(() =>
    datasets.value.reduce((a, d) => a + d.exampleCount, 0),
  );
  const judgeCount = computed(
    () => evaluations.value.filter((e) => e.evaluatorType === "llm_judge").length,
  );
  const openAnnotations = computed(
    () => annotations.value.filter((a) => a.status === "open").length,
  );

  async function loadCore() {
    loading.value = true;
    try {
      const [ds, ev, an] = await Promise.all([
        aiObsEvalsApi.getDatasets(),
        aiObsEvalsApi.getEvaluations(),
        aiObsEvalsApi.getAnnotations(),
      ]);
      datasets.value = ds.data;
      evaluations.value = ev.data;
      annotations.value = an.data;
      if (!selectedEvaluationId.value && evaluations.value.length > 0) {
        selectedEvaluationId.value = evaluations.value[0].id;
      }
    } finally {
      loading.value = false;
    }
  }

  async function loadSelected(evaluationId: string) {
    if (!evaluationId) {
      results.value = [];
      distribution.value = { ...EMPTY_DIST };
      return;
    }
    const [res, dist] = await Promise.all([
      aiObsEvalsApi.getResults(evaluationId),
      aiObsEvalsApi.getScoreDistribution(evaluationId),
    ]);
    results.value = res.data;
    distribution.value = dist;
  }

  watch(selectedEvaluationId, (id) => {
    void loadSelected(id);
  });

  onMounted(async () => {
    await loadCore();
    if (selectedEvaluationId.value) await loadSelected(selectedEvaluationId.value);
  });

  // ── Stat cards (LLM20020–LLM20027) ────────────────────────────────────────────
  const statCards = useStatPanelsFromRegistry(
    [
      "LLM20020",
      "LLM20021",
      "LLM20022",
      "LLM20023",
      "LLM20024",
      "LLM20025",
      "LLM20026",
      "LLM20027",
    ],
    {
      LLM20020: computed(() => datasets.value.length),
      LLM20021: computed(() => datasetExampleTotal.value),
      LLM20022: computed(() => evaluations.value.length),
      LLM20023: computed(() => judgeCount.value),
      LLM20024: computed(() => Math.round(distribution.value.meanScore * 1000) / 1000),
      LLM20025: computed(() => Math.round(distribution.value.passRate * 1000) / 10),
      LLM20026: computed(() => distribution.value.totalScores),
      LLM20027: computed(() => openAnnotations.value),
    },
    undefined,
    // Full-size stat cards (CARD STAT PANEL), not the small variant — the
    // registry defs default these to "small" (shared with the datasets row).
    { sizeOverride: "default" },
  );

  return {
    loading,
    datasets,
    evaluations,
    results,
    annotations,
    distribution,
    selectedEvaluationId,
    selectedEvaluation,
    statCards,
    reload: loadCore,
  };
}
