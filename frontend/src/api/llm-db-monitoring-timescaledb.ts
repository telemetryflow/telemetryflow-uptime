export const DB_MONITORING_TIMESCALEDB_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "Show me hypertable compression status",
      answer: "3 of 5 hypertables have compression enabled: metrics_raw (92% compressed, 340GB saved), logs_raw (88% compressed, 120GB saved), traces_raw (not compressed — add compression policy). Recommended: enable compression for traces_raw with segment_by='service_name' to save an estimated 80GB.",
    },
    {
      question: "How are scheduled jobs performing?",
      answer: "8 scheduled jobs: 6 successful, 1 failed (continuous aggregate refresh for metrics_1h — last failed 2h ago due to lock timeout), 1 scheduled (retention policy for logs_raw). The failed job will retry on next schedule. Consider increasing lock_timeout for the aggregate refresh job.",
    },
  ];
