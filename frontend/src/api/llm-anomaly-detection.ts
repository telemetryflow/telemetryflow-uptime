export const ANOMALY_DETECTION_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "Why is CPU spiking on node-01?",
      answer: "The CPU spike on node-01 (z-score 5.2σ) is correlated with elevated HTTP latency on api-gateway. Likely causes: GC pressure from memory leak or a traffic surge from a downstream service. Recommend scaling api-gateway horizontally and inspecting GC logs.",
    },
    {
      question: "Explain the anomaly correlation between CPU and HTTP latency",
      answer: "Anomaly event ev-001 (CPU spike, 0.94 observed vs 0.42 expected) and ev-002 (HTTP latency 1250ms vs 180ms expected) share a 2-hour temporal overlap. The statistical correlation suggests a common root cause — likely a resource-intensive request pattern hitting both the compute layer and the API tier simultaneously.",
    },
    {
      question: "What caused the memory pressure anomaly?",
      answer: "Memory utilization exceeded 3σ baseline. Common causes include heap fragmentation, unbounded in-memory caches, or a recent deployment introducing a memory leak. Check JVM/Go runtime heap metrics and recent deployment changelogs.",
    },
    {
      question: "Show me anomaly trends for the last 24 hours",
      answer: "In the last 24 hours: 8 anomaly events detected — 3 critical (CPU, HTTP latency), 5 warning (memory, log error volume). Average anomaly score: 0.71. Peak anomaly window was between 02:00–04:00 UTC. CPU utilization anomalies account for 38% of all events.",
    },
  ];
