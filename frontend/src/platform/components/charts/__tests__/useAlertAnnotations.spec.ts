import {
  buildAlertMarkLine,
  buildAlertMarkPoints,
  buildAlertTooltipHtml,
  severityColor,
} from "../useAlertAnnotations";
import type { Alert } from "@/types";

function makeAlert(overrides: Partial<Alert> = {}): Alert {
  return {
    id: "inst-1",
    ruleId: "rule-1",
    ruleName: "High CPU on web-01",
    status: "firing",
    severity: "critical",
    value: 95,
    labels: {},
    annotations: { summary: "CPU over threshold" },
    startsAt: 1714000000000,
    updatedAt: 1714000000000,
    ...overrides,
  } as Alert;
}

describe("useAlertAnnotations", () => {
  describe("severityColor()", () => {
    it("should map severity to a hex color", () => {
      expect(severityColor("critical")).toBe("#ef4444");
      expect(severityColor("warning")).toBe("#f59e0b");
      expect(severityColor("info")).toBe("#3b82f6");
    });
  });

  describe("buildAlertMarkLine()", () => {
    it("should return null when there are no alerts", () => {
      expect(buildAlertMarkLine([])).toBeNull();
    });

    it("should build a vertical markLine at each alert startsAt", () => {
      const alerts = [makeAlert({ startsAt: 1000 }), makeAlert({ id: "i2", startsAt: 2000, severity: "warning" })];
      const markLine = buildAlertMarkLine(alerts);
      expect(markLine).not.toBeNull();
      const data = (markLine as any).data as any[];
      expect(data.length).toBe(2);
      // Each entry is [{ xAxis: ts }, { yAxis: 'max' }] vertical line
      expect(data[0][0].xAxis).toBe(1000);
      expect(data[1][0].xAxis).toBe(2000);
    });

    it("should color markLines by severity", () => {
      const alerts = [makeAlert({ severity: "critical" })];
      const markLine = buildAlertMarkLine(alerts) as any;
      expect(markLine.lineStyle.color).toBe("#ef4444");
    });

    it("should expose the alert in the markLine label formatter for tooltips", () => {
      const alerts = [makeAlert({ ruleName: "MyAlert", priority: "P1" })];
      const markLine = buildAlertMarkLine(alerts) as any;
      expect(typeof markLine.label.formatter).toBe("function");
    });
  });

  describe("buildAlertMarkPoints()", () => {
    it("should return null when there are no alerts", () => {
      expect(buildAlertMarkPoints([])).toBeNull();
    });

    it("should build a markPoint per alert positioned at startsAt", () => {
      const alerts = [makeAlert({ startsAt: 1000 }), makeAlert({ id: "i2", startsAt: 2000 })];
      const markPoint = buildAlertMarkPoints(alerts) as any;
      const data = markPoint.data as any[];
      expect(data.length).toBe(2);
      expect(data[0].xAxis).toBe(1000);
      expect(data[1].xAxis).toBe(2000);
    });
  });

  describe("buildAlertTooltipHtml()", () => {
    it("should render rule name + severity + value at minimum", () => {
      const html = buildAlertTooltipHtml(makeAlert());
      expect(html).toContain("High CPU on web-01");
      // severity is uppercased via CSS text-transform in the rendered tooltip
      expect(html.toLowerCase()).toContain("critical");
      expect(html).toContain("95");
    });

    it("should render priority badge when present", () => {
      const html = buildAlertTooltipHtml(makeAlert({ priority: "P1" }));
      expect(html).toContain("P1");
    });

    it("should render caption when present", () => {
      const html = buildAlertTooltipHtml(makeAlert({ caption: "CPU saturation" }));
      expect(html).toContain("CPU saturation");
    });

    it("should render impacted resources list when present", () => {
      const html = buildAlertTooltipHtml(makeAlert({ impactedResources: ["web-01", "web-02"] }));
      expect(html).toContain("web-01");
      expect(html).toContain("web-02");
    });

    it("should render policy name when present", () => {
      const html = buildAlertTooltipHtml(makeAlert({ policy: { name: "Escalate SRE" } }));
      expect(html).toContain("Escalate SRE");
    });

    it("should render tags as key=value chips when present", () => {
      const html = buildAlertTooltipHtml(
        makeAlert({ tags: [{ key: "env", value: "prod", category: "environment" }] }),
      );
      expect(html).toContain("env");
      expect(html).toContain("prod");
    });

    it("should render a snapshot link when snapshotUrl is present", () => {
      const html = buildAlertTooltipHtml(makeAlert({ snapshotUrl: "https://cdn/x.svg" }));
      expect(html).toContain("https://cdn/x.svg");
    });
  });
});
