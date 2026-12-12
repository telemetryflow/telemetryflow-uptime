import { QueueMaintenanceScheduler } from "../queue-maintenance.scheduler";
import { QueueService } from "../queue.service";
import type { QueueStats } from "../interfaces/queue.interface";

describe("QueueMaintenanceScheduler", () => {
  let scheduler: QueueMaintenanceScheduler;
  let queueService: jest.Mocked<QueueService>;

  const ENV_KEYS = [
    "QUEUE_DLQ_MAX_AGE_MS",
    "QUEUE_DLQ_TRIM_LIMIT",
    "QUEUE_DLQ_MAX_JOBS",
    "QUEUE_TELEMETRY_STALE_MS",
    "QUEUE_TELEMETRY_TRIM_LIMIT",
    "QUEUE_TELEMETRY_MAX_WAITING",
  ];

  beforeEach(() => {
    for (const k of ENV_KEYS) delete process.env[k];
    queueService = {
      getDeadLetterStats: jest.fn(),
      cleanDeadLetter: jest.fn().mockResolvedValue(0),
      cleanJobs: jest.fn().mockResolvedValue(0),
      getStats: jest.fn(),
    } as unknown as jest.Mocked<QueueService>;
    scheduler = new QueueMaintenanceScheduler(queueService);
  });

  afterAll(() => {
    for (const k of ENV_KEYS) delete process.env[k];
  });

  const stats = (over: Partial<QueueStats>): QueueStats =>
    ({
      name: "otlp-ingestion",
      waiting: 10,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: 0,
      ...over,
    }) as QueueStats;

  describe("maintainDeadLetter", () => {
    it("trims by age only when under the count cap", async () => {
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: true,
        count: 100,
      });

      await scheduler.maintain();

      // Access private method via the cron entry point
      expect(queueService.cleanDeadLetter).toHaveBeenCalledWith(
        6 * 3_600_000,
        5000,
      );
      // No grace-0 backstop call
      expect(queueService.cleanDeadLetter).not.toHaveBeenCalledWith(
        0,
        expect.anything(),
      );
    });

    it("engages the count-cap backstop when over the cap", async () => {
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: true,
        count: 10_000,
      });

      await scheduler.maintain();

      expect(queueService.cleanDeadLetter).toHaveBeenCalledWith(
        6 * 3_600_000,
        5000,
      );
      // count(10000) - cap(500, QUEUE_DLQ_MAX_JOBS default) + limit(5000) = 14500
      expect(queueService.cleanDeadLetter).toHaveBeenCalledWith(0, 14_500);
    });

    it("respects env overrides for cap and grace", async () => {
      process.env.QUEUE_DLQ_MAX_AGE_MS = "60000";
      process.env.QUEUE_DLQ_MAX_JOBS = "500";
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: true,
        count: 600,
      });

      await scheduler.maintain();

      expect(queueService.cleanDeadLetter).toHaveBeenCalledWith(60_000, 5000);
      // count(600) - cap(500) + limit(5000, default) = 5100
      expect(queueService.cleanDeadLetter).toHaveBeenCalledWith(0, 5100);
    });

    it("is a no-op when the DLQ is disabled", async () => {
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: false,
        count: 0,
      });

      await scheduler.maintain();

      expect(queueService.cleanDeadLetter).not.toHaveBeenCalled();
    });

    it("never throws when stats fail", async () => {
      queueService.getDeadLetterStats.mockRejectedValue(
        new Error("valkey down"),
      );

      await expect(scheduler.maintain()).resolves.not.toThrow();
    });
  });

  describe("maintainTelemetryBacklog", () => {
    it("trims stale wait + delayed jobs on telemetry queues", async () => {
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: true,
        count: 0,
      });
      queueService.getStats.mockResolvedValue(stats({}));

      await scheduler.maintain();

      const queueNames = queueService.getStats.mock.calls.map((c) => c[0]);
      expect(queueNames).toEqual(
        expect.arrayContaining(["otlp-ingestion", "telemetry-processing"]),
      );

      for (const name of queueNames) {
        expect(queueService.cleanJobs).toHaveBeenCalledWith(
          name,
          15 * 60_000,
          5000,
          "wait",
        );
        expect(queueService.cleanJobs).toHaveBeenCalledWith(
          name,
          15 * 60_000,
          5000,
          "delayed",
        );
      }
      // No grace-0 backstop
      expect(queueService.cleanJobs).not.toHaveBeenCalledWith(
        expect.anything(),
        0,
        expect.anything(),
        "wait",
      );
    });

    it("engages the waiting count-cap backstop when over cap", async () => {
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: true,
        count: 0,
      });
      queueService.getStats.mockResolvedValue(stats({ waiting: 9000 }));

      await scheduler.maintain();

      // waiting(9000) - cap(800, QUEUE_TELEMETRY_MAX_WAITING default) + limit(5000) = 13200
      expect(queueService.cleanJobs).toHaveBeenCalledWith(
        expect.anything(),
        0,
        13200,
        "wait",
      );
    });

    it("skips a telemetry queue when stats fail", async () => {
      queueService.getDeadLetterStats.mockResolvedValue({
        enabled: true,
        count: 0,
      });
      queueService.getStats.mockRejectedValue(new Error("boom"));

      await expect(scheduler.maintain()).resolves.not.toThrow();
      expect(queueService.cleanJobs).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        "delayed",
      );
    });
  });
});
