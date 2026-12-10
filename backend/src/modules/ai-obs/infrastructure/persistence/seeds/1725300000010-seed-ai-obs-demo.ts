import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { primaryOrg } from "@/database/shared/SeedTenancy";

/**
 * AI Observability — minimal demo seed.
 *
 * Idempotent. Seeds the default (primary) organization with:
 *   - one demo registered agent ("Support Assistant")
 *   - one demo dataset ("Support QA Golden Set")
 *
 * Brand-neutral content, no secrets. Resolves the org UUID from PostgreSQL by
 * code so ClickHouse/PG IDs stay aligned. Skips cleanly if the tables or the
 * org are absent (migrations / org seed not yet run).
 */
export class SeedAiObsDemo1725300000010 extends BaseSeed {
  name = "SeedAiObsDemo1725300000010";
  moduleName = "ai-obs";
  order = 1;
  dependencies = ["OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding AI-Obs demo data...");

    const tables = await dataSource.query(`
      SELECT
        to_regclass('public.aiobs_registered_agents') AS agents,
        to_regclass('public.aiobs_datasets') AS datasets
    `);
    if (!tables[0]?.agents || !tables[0]?.datasets) {
      this.logError(
        "AI-Obs tables do not exist yet. Run migrations first — skipping.",
      );
      return;
    }

    const org = await this.findRecord<{ organization_id: string }>(
      dataSource,
      "organizations",
      { code: primaryOrg().code },
    );
    if (!org) {
      this.logError(
        `Organization ${primaryOrg().code} not found — run OrganizationsSeed first.`,
      );
      return;
    }
    const organizationId = org.organization_id;

    const agentInserted = await this.insertIfNotExists(
      dataSource,
      "aiobs_registered_agents",
      {
        organization_id: organizationId,
        name: "Support Assistant",
        slug: "support-assistant",
        description:
          "Demo first-party AI agent that answers product support questions.",
        agent_kind: "agent",
        owner: "Platform Team",
        source: "first_party",
        status: "active",
        metadata: JSON.stringify({ demo: true }),
      },
      ["organization_id", "slug"],
    );
    agentInserted
      ? this.logSuccess("Registered demo agent: support-assistant")
      : this.logSkip("Demo agent support-assistant already exists");

    // Built-in agents that map to REAL span emitters, so their
    // /signals/ai-obs/agents detail panels show real per-agent trends:
    //   - ask-tfo-assistant ← Ask-TFO-Assistant chat (Chat.controller emits agent_slug)
    //   - llm-playground    ← LLM Playground runs (PlaygroundRunner emits agent_slug)
    const builtInAgents = [
      {
        slug: "ask-tfo-assistant",
        name: "Ask TFO-Assistant",
        description:
          "Built-in first-party assistant. Trends are sourced from real Ask-TFO-Assistant chat activity.",
        agent_kind: "assistant",
        owner: "Platform",
      },
      {
        slug: "llm-playground",
        name: "LLM Playground",
        description:
          "Built-in Playground runner. Trends are sourced from real Playground model-comparison runs.",
        agent_kind: "agent",
        owner: "Platform",
      },
    ];
    for (const a of builtInAgents) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "aiobs_registered_agents",
        {
          organization_id: organizationId,
          name: a.name,
          slug: a.slug,
          description: a.description,
          agent_kind: a.agent_kind,
          owner: a.owner,
          source: "first_party",
          status: "active",
          metadata: JSON.stringify({ builtIn: true }),
        },
        ["organization_id", "slug"],
      );
      inserted
        ? this.logSuccess(`Registered built-in agent: ${a.slug}`)
        : this.logSkip(`Built-in agent ${a.slug} already exists`);
    }

    // Demo datasets — mirror the frontend AI-Obs evals mock (ai-obs-evals.ts
    // mockDatasets) so a live-seeded demo shows the SAME catalog as mock mode:
    // slug / name / source / example_count match 1:1. example_count is the
    // denormalized list-view count (no aiobs_dataset_examples rows are seeded,
    // same as mock mode, which also only renders the number).
    const datasets = [
      {
        name: "Support QA Golden Set",
        slug: "support-qa-golden-set",
        description:
          "Demo dataset of reference support Q&A examples for evals and experiments.",
        source: "manual",
        example_count: 40,
      },
      {
        name: "RAG Retrieval Eval",
        slug: "rag-retrieval",
        description: "Curated examples for RAG Retrieval Eval.",
        source: "manual",
        example_count: 65,
      },
      {
        name: "Agent Tool-Use Traces",
        slug: "agent-tool-use",
        description: "Curated examples for Agent Tool-Use Traces.",
        source: "trace_sample",
        example_count: 90,
      },
    ];
    for (const d of datasets) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "aiobs_datasets",
        {
          organization_id: organizationId,
          name: d.name,
          slug: d.slug,
          description: d.description,
          version: 1,
          source: d.source,
          example_count: d.example_count,
          metadata: JSON.stringify({ demo: true }),
        },
        ["organization_id", "slug"],
      );
      inserted
        ? this.logSuccess(`Created demo dataset: ${d.slug}`)
        : this.logSkip(`Demo dataset ${d.slug} already exists`);
    }

    // Evaluations + run results + annotations — mirror the frontend AI-Obs
    // evals mock (ai-obs-evals.ts: MOCK_EVALUATORS, mockEvaluations,
    // mockResults, mockAnnotations) so a live-seeded demo shows the SAME
    // Evaluations / Results / Annotations surface as mock mode. evaluator_type
    // / evaluator_name, dataset linkage (by i % datasets.length), run labels,
    // pass rates, mean scores, and annotation labels/scores/status all match
    // the mock 1:1.
    const evaluators = [
      { name: "helpfulness-judge", type: "llm_judge" },
      { name: "correctness-judge", type: "llm_judge" },
      { name: "toxicity-guard", type: "llm_judge" },
      { name: "exact-match", type: "code" },
    ];
    // Same order as the datasets[] above (mock maps datasets[i % length]).
    const datasetSlugByIndex = [
      "support-qa-golden-set",
      "rag-retrieval",
      "agent-tool-use",
    ];
    const datasetNameBySlug: Record<string, string> = {
      "support-qa-golden-set": "Support QA Golden Set",
      "rag-retrieval": "RAG Retrieval Eval",
      "agent-tool-use": "Agent Tool-Use Traces",
    };
    const JUDGE_PROMPT =
      "Score the actual output for accuracy and helpfulness from 0 to 1.";

    for (let i = 0; i < evaluators.length; i++) {
      const e = evaluators[i];
      const datasetSlug = datasetSlugByIndex[i % datasetSlugByIndex.length];
      const datasetName = datasetNameBySlug[datasetSlug];
      const evalName = `${e.name} on ${datasetName}`;

      // Resolve the seeded dataset UUID (inserted above) for the FK.
      const dataset = await this.findRecord<{ id: string }>(
        dataSource,
        "aiobs_datasets",
        { organization_id: organizationId, slug: datasetSlug },
      );
      const datasetId = dataset?.id ?? null;

      const evalInserted = await this.insertIfNotExists(
        dataSource,
        "aiobs_evaluations",
        {
          organization_id: organizationId,
          dataset_id: datasetId,
          name: evalName,
          evaluator_type: e.type,
          evaluator_name: e.name,
          config: JSON.stringify({ demo: true, scale: "0-1" }),
          judge_prompt: e.type === "llm_judge" ? JUDGE_PROMPT : null,
          status: "active",
        },
        ["organization_id", "name"],
      );
      evalInserted
        ? this.logSuccess(`Created demo evaluation: ${evalName}`)
        : this.logSkip(`Demo evaluation already exists: ${evalName}`);

      // Resolve the evaluation UUID (whether just inserted or pre-existing) so
      // results + annotations can link to it.
      const evaluation = await this.findRecord<{ id: string }>(
        dataSource,
        "aiobs_evaluations",
        { organization_id: organizationId, name: evalName },
      );
      if (!evaluation) continue;
      const evaluationId = evaluation.id;

      // Representative run history — mirrors mockResults() (5 runs per eval).
      for (let r = 0; r < 5; r++) {
        const total = 40 + r * 3;
        const passRate = 0.72 + (r % 3) * 0.06;
        const passed = Math.round(total * passRate);
        const meanScore = Number((0.68 + (r % 4) * 0.05).toFixed(3));
        const runLabel = `run #${5 - r}`;
        const resultInserted = await this.insertIfNotExists(
          dataSource,
          "aiobs_eval_results",
          {
            evaluation_id: evaluationId,
            organization_id: organizationId,
            run_label: runLabel,
            total_examples: total,
            passed_count: passed,
            failed_count: total - passed,
            pass_rate: Number(passRate.toFixed(4)),
            mean_score: meanScore,
            status: "completed",
            summary: JSON.stringify({ demo: true }),
          },
          ["evaluation_id", "run_label"],
        );
        if (resultInserted) {
          this.logSuccess(`  + eval result ${runLabel} for ${e.name}`);
        }
      }
    }

    // Human annotation queue — mirrors mockAnnotations() (5 rows). Linked to the
    // first seeded evaluation so judge-vs-human agreement has an anchor. The
    // uniqueKey uses (org, label, note, status) — all non-null in this data and
    // collectively unique across the 5 rows (idempotent re-seed).
    const firstEvalName = `${evaluators[0].name} on ${datasetNameBySlug[datasetSlugByIndex[0]]}`;
    const firstEval = await this.findRecord<{ id: string }>(
      dataSource,
      "aiobs_evaluations",
      { organization_id: organizationId, name: firstEvalName },
    );
    const annotationLabels = [
      "hallucination",
      "correct",
      "off-topic",
      "unsafe",
      "correct",
    ];
    for (let i = 0; i < annotationLabels.length; i++) {
      const label = annotationLabels[i];
      const isTrace = i % 2 === 0;
      const status = i < 2 ? "open" : "resolved";
      const annInserted = await this.insertIfNotExists(
        dataSource,
        "aiobs_annotations",
        {
          organization_id: organizationId,
          target_type: isTrace ? "trace" : "example",
          trace_id: isTrace ? `llm-trace-${i}` : null,
          evaluation_id: firstEval?.id ?? null,
          label,
          score: Number((0.3 + (i % 5) * 0.15).toFixed(2)),
          passed: label === "correct",
          note: `Reviewer note for ${label}`,
          status,
        },
        ["organization_id", "label", "note", "status"],
      );
      annInserted
        ? this.logSuccess(`Created demo annotation: ${label} (${status})`)
        : this.logSkip(`Demo annotation already exists: ${label} (${status})`);
    }

    this.log("AI-Obs demo seed complete");
  }
}
