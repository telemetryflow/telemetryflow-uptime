import { renderAlertSnapshotSvg, AlertSnapshotInput } from "../AlertSnapshotRenderer";

describe("renderAlertSnapshotSvg", () => {
  const baseInput: AlertSnapshotInput = {
    title: "High CPU on web-01",
    severity: "critical",
    priority: "P1",
    caption: "CPU saturation imminent",
    currentValue: 95,
    threshold: 80,
    unit: "%",
    metricLabel: "avg(cpu_usage)",
    series: [40, 55, 62, 70, 78, 88, 95],
    ruleName: "High CPU Alert",
    firedAt: new Date("2026-08-07T10:00:00Z"),
  };

  it("should produce a valid SVG document string", () => {
    const svg = renderAlertSnapshotSvg(baseInput);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trim().endsWith("</svg>")).toBe(true);
    expect(svg).toContain("xmlns=\"http://www.w3.org/2000/svg\"");
  });

  it("should embed the title and caption in the output", () => {
    const svg = renderAlertSnapshotSvg(baseInput);
    expect(svg).toContain("High CPU on web-01");
    expect(svg).toContain("CPU saturation imminent");
  });

  it("should render the current value and threshold", () => {
    const svg = renderAlertSnapshotSvg(baseInput);
    expect(svg).toContain("95");
    expect(svg).toContain("80");
  });

  it("should use severity-specific colors for critical/warning/info", () => {
    const critical = renderAlertSnapshotSvg({ ...baseInput, severity: "critical" });
    const warning = renderAlertSnapshotSvg({ ...baseInput, severity: "warning" });
    const info = renderAlertSnapshotSvg({ ...baseInput, severity: "info" });
    // Critical uses a red accent (#E5484D), warning amber (#F5A623), info blue (#3B82F6)
    expect(critical).toContain("#E5484D");
    expect(warning).toContain("#F5A623");
    expect(info).toContain("#3B82F6");
  });

  it("should render a polyline path when a series is provided", () => {
    const svg = renderAlertSnapshotSvg(baseInput);
    expect(svg).toContain("<polyline");
    expect(svg).toContain("points=");
  });

  it("should render a dashed threshold reference line", () => {
    const svg = renderAlertSnapshotSvg(baseInput);
    expect(svg.toLowerCase()).toContain("threshold");
    expect(svg).toContain("stroke-dasharray");
  });

  it("should render priority badge when provided", () => {
    const svg = renderAlertSnapshotSvg(baseInput);
    expect(svg).toContain("P1");
  });

  it("should escape XML-special characters in title/caption to prevent broken SVG", () => {
    const svg = renderAlertSnapshotSvg({
      ...baseInput,
      title: "a < b & c > d \"ok\"",
      caption: "x & y < z>",
    });
    expect(svg).toContain("&lt;");
    expect(svg).toContain("&gt;");
    expect(svg).toContain("&amp;");
    // No raw unescaped ampersand in text content
    expect(svg).not.toMatch(/>[^<]*&[^a-z#]/i);
  });

  it("should render gracefully without optional fields (no series, no caption)", () => {
    const svg = renderAlertSnapshotSvg({
      title: "Simple Alert",
      severity: "warning",
    });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trim().endsWith("</svg>")).toBe(true);
  });

  it("should be deterministic — the same input (incl. ISO firedAt) reproduces an identical SVG, enabling recreation from stored metadata", () => {
    const input: AlertSnapshotInput = {
      title: "High CPU on web-01",
      severity: "critical",
      priority: "P1",
      currentValue: 95,
      threshold: 80,
      unit: "%",
      series: [40, 55, 70, 88, 95],
      firedAt: "2026-08-07T10:00:00.000Z",
    };
    const first = renderAlertSnapshotSvg(input);
    const reproduced = renderAlertSnapshotSvg({ ...input });
    expect(reproduced).toBe(first);
  });

  it("should accept an ISO string firedAt (round-tripped from JSON metadata) and render it as time labels", () => {
    const svg = renderAlertSnapshotSvg({
      title: "x",
      severity: "info",
      firedAt: "2026-08-07T10:00:00.000Z",
    });
    // The renderer formats firedAt to a stable HH:mm (UTC) for the footer +
    // x-axis tick instead of emitting the raw ISO string.
    expect(svg).toContain("10:00");
  });

  it("should label the y-axis with the value unit and value ticks", () => {
    const svg = renderAlertSnapshotSvg({
      title: "Throughput",
      severity: "warning",
      unit: "req/s",
      series: [100, 200, 300],
      threshold: 250,
    });
    // The unit appears rotated on the y-axis...
    expect(svg).toContain("req/s");
    // ...and y-axis value ticks are rendered (the mid tick of series 100..300
    // with headroom is 200).
    expect(svg).toContain("200");
  });

  it("should label the x-axis with time ticks across the window", () => {
    const svg = renderAlertSnapshotSvg({
      title: "x",
      severity: "warning",
      firedAt: "2026-08-07T10:00:00.000Z",
      windowMs: 2 * 3_600_000, // 2h window → start at 08:00
      series: [1, 2, 3],
    });
    // End tick = firedAt (10:00 AM UTC), start tick = firedAt - windowMs (8:00 AM).
    // Labels use the `Mon DD YYYY, h:mm AM/PM` UTC format.
    expect(svg).toContain("10:00 AM");
    expect(svg).toContain("8:00 AM");
  });
});
