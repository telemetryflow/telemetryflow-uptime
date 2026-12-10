export const DB_MONITORING_AWS_RDS_MYSQL_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "Show me Performance Insights data",
      answer: "Performance Insights: Average DB load 12.5 sessions. Top SQL by load: (1) SELECT FROM orders — 4.2 sessions avg active, 34% of load, (2) INSERT INTO metrics — 2.8 sessions, 22%, (3) UPDATE inventory — 1.9 sessions, 15%. Top wait events: CPU 38%, I/O 29%, lock_wait 12%. Instance class: db.r6g.2xlarge (8 vCPU).",
    },
    {
      question: "What is the ReplicaLag for read replicas?",
      answer: "Read replica lag: replica-1 at 1.8s, replica-2 at 2.1s. Both within normal range (<5s warning, <30s critical). Binlog dump thread is active and processing events at 4,200 events/s. Replica I/O thread: Running. Replica SQL thread: Running. No replication errors in the error log.",
    },
    {
      question: "How is the EBS BurstBalance?",
      answer: "EBS BurstBalance: 78% (3,900/5,000 credits). Burst rate: 120 credits/min. Sustained IOPS: 3,200 (baseline 3,000). If the current I/O pattern continues, the balance will deplete in ~42 minutes. Consider enabling Provisioned IOPS (io2) if burst credits are consistently depleted.",
    },
  ];
