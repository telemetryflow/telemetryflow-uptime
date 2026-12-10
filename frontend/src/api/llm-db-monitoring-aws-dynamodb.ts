export const DB_MONITORING_AWS_DYNAMODB_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the consumed capacity?",
      answer: "Consumed capacity (last hour): 12,400 RCUs, 3,200 WCUs. Provisioned: 15,000 RCUs (on-demand auto-scaling), 5,000 WCUs. Throttled requests: 0. Utilization: 82.6% read, 64% write. The tables are operating within provisioned capacity with healthy headroom for burst traffic.",
    },
    {
      question: "Are there any throttled requests?",
      answer: "Throttled requests: 0 in the last 24 hours. ProvisionedThroughputExceededException: 0 occurrences. The adaptive capacity feature is absorbing temporary spikes. On-demand mode tables show no throttling. Write throttling risk: the `EventLog` table is at 92% of provisioned WCUs — consider increasing capacity.",
    },
    {
      question: "Which partitions are hot?",
      answer: "Hot partition analysis: 2 partitions exceed the 1,000 RCU/s per-partition limit on the `UserSessions` table. Partition key `user_id:usr_8472` is receiving 2,800 RCU/s. Recommendation: add a random suffix to the partition key (e.g., `user_id:usr_8472_03`) to distribute load across more partitions.",
    },
  ];
