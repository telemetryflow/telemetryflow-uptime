export class JobSnapshot {
  id: string;
  instanceId: string;
  jobId: number;
  applicationName: string;
  scheduleInterval: string;
  maxRuntime: string;
  lastRunStatus: string;
  lastRunStartedAt: Date | null;
  lastRunFinishedAt: Date | null;
  lastSuccessfulRun: Date | null;
  totalRuns: number;
  totalFailures: number;
  createdAt = new Date();

  private constructor() {}

  static create(props: CreateJobSnapshotProps): JobSnapshot {
    const snapshot = new JobSnapshot();
    snapshot.id = props.id;
    snapshot.instanceId = props.instanceId;
    snapshot.jobId = props.jobId;
    snapshot.applicationName = props.applicationName;
    snapshot.scheduleInterval = props.scheduleInterval;
    snapshot.maxRuntime = props.maxRuntime;
    snapshot.lastRunStatus = props.lastRunStatus;
    snapshot.lastRunStartedAt = props.lastRunStartedAt;
    snapshot.lastRunFinishedAt = props.lastRunFinishedAt;
    snapshot.lastSuccessfulRun = props.lastSuccessfulRun;
    snapshot.totalRuns = props.totalRuns;
    snapshot.totalFailures = props.totalFailures;
    snapshot.createdAt = new Date();
    return snapshot;
  }

  get successRate(): number {
    if (this.totalRuns === 0) return 100;
    return ((this.totalRuns - this.totalFailures) / this.totalRuns) * 100;
  }
}

export interface CreateJobSnapshotProps {
  id: string;
  instanceId: string;
  jobId: number;
  applicationName: string;
  scheduleInterval: string;
  maxRuntime: string;
  lastRunStatus: string;
  lastRunStartedAt: Date | null;
  lastRunFinishedAt: Date | null;
  lastSuccessfulRun: Date | null;
  totalRuns: number;
  totalFailures: number;
}
