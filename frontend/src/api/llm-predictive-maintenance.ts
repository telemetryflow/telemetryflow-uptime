export const PREDICTIVE_MAINTENANCE_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "Which resources have the highest failure probability?",
      answer: "Top 3 resources by failure probability (24h horizon): (1) node-03 disk — 87% (degrading trend, 6% free), (2) api-gateway CPU — 74% (Holt-Winters model, seasonal overload pattern), (3) payment-db memory — 68% (linear regression, 92% utilization). Recommend immediate capacity review for node-03.",
    },
    {
      question: "Explain the health score trend for node-01 over the last 7 days",
      answer: "node-01 health score dropped from 82 to 61 over 7 days. Primary drivers: CPU weight (0.25) contributed −9 points due to sustained 88% utilization, disk weight (0.15) contributed −7 points as free space fell below 15%. Current status: Warning. At this rate, critical threshold (40) will be reached in ~4 days.",
    },
    {
      question: "What is the predicted time to failure for disk storage?",
      answer: "Linear regression model 'Disk Exhaustion' predicts: node-03 /data volume reaches 100% capacity in approximately 31 hours (high confidence, R²=0.94). node-07 /var/log reaches capacity in ~18 days (medium confidence, R²=0.72). Recommended action: provision additional storage or archive logs for node-03 immediately.",
    },
    {
      question: "Show me all high-risk predictions for the next 24 hours",
      answer: "5 high-risk predictions (>70% failure probability, 24h horizon): node-03 disk (87%), api-gateway CPU (74%), payment-db memory (68% — upgraded to high-risk in last cycle), worker-02 network saturation (71%), k8s-node-05 pressure score (73%). 3 alert instances generated. Review prediction models for accuracy calibration.",
    },
  ];
