export const COST_OPTIMIZATION_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is my total cloud spend this month?",
      answer: "Your total cloud spend month-to-date is $5,620 across 3 providers: AWS ($4,200), GCP ($1,100), and DigitalOcean ($320). This is 12% higher than the same period last month. The primary driver is EC2 usage increase on the AWS production account.",
    },
    {
      question: "Which services are costing the most?",
      answer: "Top 5 services by cost: EC2 ($1,820), RDS ($680), Compute Engine ($560), S3 ($240), DigitalOcean Droplets ($320). EC2 alone accounts for 32% of total spend. Consider rightsizing the m5.2xlarge instances in us-east-1 — they average 35% CPU utilization.",
    },
    {
      question: "What optimization recommendations are available?",
      answer: "5 open recommendations with $1,240/mo estimated savings: (1) Rightsize 12 EC2 instances ($580/mo), (2) Purchase RI for RDS Multi-AZ ($340/mo), (3) Delete 47 unattached EBS volumes ($120/mo), (4) Switch to Committed Use Discounts for GCP Compute ($200/mo). Confidence scores range from 0.85 to 0.95.",
    },
    {
      question: "How are my budgets performing?",
      answer: "3 active budgets: 'AWS Production' at 78% ($7,800/$10,000 — warning threshold crossed), 'GCP Staging' at 45% ($900/$2,000 — ok), 'Overall Cloud' at 62% ($5,620/$9,000 — ok). The AWS Production budget is projected to exceed by month-end at current trajectory.",
    },
  ];
