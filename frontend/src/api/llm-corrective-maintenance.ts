export const CORRECTIVE_MAINTENANCE_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "Generate a remediation plan for the current CPU anomaly",
      answer: "I've analyzed the CPU anomaly on api-gateway. Proposed plan: (1) Investigate: review GC logs and heap metrics on the affected pod — estimated 15 min. (2) Manual: scale api-gateway from 2 to 4 replicas — low risk. (3) Investigate: audit recent deployments for memory regressions. Risk level: medium. Shall I submit this plan for approval?",
    },
    {
      question: "What actions are in the latest proposed remediation plan?",
      answer: "The latest plan 'Address CPU Spike on api-gateway' (proposed 2h ago, risk: medium) contains 3 actions: [1] Investigate GC logs (pending), [2] Scale api-gateway horizontally (pending), [3] Review recent deployment diff (pending). No actions have been executed yet — the plan is awaiting approval.",
    },
    {
      question: "Why was the last remediation plan rejected?",
      answer: "Plan 'Restart payment-service pods' was rejected by admin@org.com with comment: 'Restarting payment pods during business hours is high risk. Schedule for maintenance window at 02:00 UTC.' Rejection recorded at 14:32 UTC. You can create a revised plan with a deferred execution schedule.",
    },
    {
      question: "Show me completed remediations in the last 7 days",
      answer: "7 remediation plans completed in the last 7 days: 5 successful (71%), 2 failed. Average of 2.8 actions per plan. Most common trigger: anomaly-detected (5 plans). Failed plans were for memory exhaustion on legacy-worker nodes — root cause traced to a misconfigured memory limit in the Helm chart.",
    },
  ];
