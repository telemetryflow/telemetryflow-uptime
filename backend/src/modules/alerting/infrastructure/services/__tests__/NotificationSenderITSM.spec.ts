import { NotificationSender } from "../NotificationSender";
import type { AlertNotification } from "../INotificationSender";

// The SSRF guard DNS-resolves every outbound URL (dns/promises). In tests that
// means real lookups on the fake ITSM hosts — slow and non-deterministic, and it
// blocks the mocked fetch. Stub it to always pass so the ITSM HTTP path runs.
jest.mock("@/shared/ssrf-guard", () => ({
  assertPublicUrl: jest.fn().mockResolvedValue(undefined),
}));

/* ── Test fixtures ───────────────────────────────────────────────────── */

const configService = { get: (_k: string) => undefined } as never;

function makeNotification(
  overrides: Partial<AlertNotification> = {},
): AlertNotification {
  return {
    alertInstanceId: "inst-1",
    alertRuleId: "rule-1",
    alertRuleName: "CPU Saturation",
    severity: "critical",
    status: "firing",
    title: "CPU usage above 90%",
    description: "Node prod-vm-001 CPU at 96%",
    currentValue: 96,
    threshold: 90,
    labels: { host: "prod-vm-001" },
    annotations: {},
    startsAt: new Date("2026-08-17T10:00:00Z"),
    organizationId: "org-1",
    fingerprint: "fp-abc123",
    ...overrides,
  };
}

/** fetch mock: records calls, returns queued responses per-URL substring. */
interface MockCall {
  method: string;
  url: string;
  body: any;
  headers: Record<string, string>;
}

function mockFetch(
  responses: Array<{ match: string; status: number; body: unknown }>,
) {
  const calls: MockCall[] = [];
  const globalFetch = global.fetch;
  global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    const hit = responses.find((r) => u.includes(r.match));
    calls.push({
      method: init?.method ?? "GET",
      url: u,
      body: init?.body ? JSON.parse(String(init.body)) : null,
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return new Response(JSON.stringify(hit?.body ?? {}), {
      status: hit?.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      global.fetch = globalFetch;
    },
  };
}

describe("NotificationSender — ServiceNow ITSM", () => {
  let sender: NotificationSender;

  beforeEach(() => {
    sender = new NotificationSender(configService);
  });

  it("creates an incident on firing with severity mapping + correlation id", async () => {
    const mock = mockFetch([
      {
        match: "/api/now/table/incident",
        status: 201,
        body: { result: { sys_id: "sys-1", number: "INC0010001" } },
      },
    ]);
    try {
      const result = await sender.send(
        "servicenow",
        {
          servicenow: {
            instanceUrl: "https://demo.service-now.com",
            username: "int.user",
            password: "secret",
            assignmentGroup: "IT Ops",
          },
        },
        makeNotification({ severity: "critical" }),
      );
      expect(result.success).toBe(true);
      expect(result.channelType).toBe("servicenow");

      const create = mock.calls[0];
      expect(create.method).toBe("POST");
      expect(create.url).toContain("/api/now/table/incident");
      expect(create.headers.Authorization).toBe(
        `Basic ${Buffer.from("int.user:secret").toString("base64")}`,
      );
      expect(create.body.correlation_id).toBe("fp-abc123");
      expect(create.body.urgency).toBe("1");
      expect(create.body.impact).toBe("1");
      expect(create.body.assignment_group).toBe("IT Ops");
      expect(create.body.short_description).toContain("CPU usage above 90%");
    } finally {
      mock.restore();
    }
  });

  it("maps warning severity to urgency/impact 2", async () => {
    const mock = mockFetch([
      { match: "/api/now/table/", status: 201, body: { result: { sys_id: "s" } } },
    ]);
    try {
      await sender.send(
        "servicenow",
        {
          servicenow: {
            instanceUrl: "https://demo.service-now.com",
            username: "u",
            password: "p",
            impact: "3",
          },
        },
        makeNotification({ severity: "warning" }),
      );
      const create = mock.calls[0];
      expect(create.body.urgency).toBe("2");
      expect(create.body.impact).toBe("3"); // channel-configured impact wins
    } finally {
      mock.restore();
    }
  });

  it("resolves the open incident on resolved via correlation_id", async () => {
    // sys_id must be a real 32-char-hex ServiceNow identifier: the sender
    // validates /^[0-9a-f]{32}$/i before embedding it in the PATCH URL path
    // (injection defence-in-depth), so a placeholder like "sys-42" is rejected.
    const mock = mockFetch([
      {
        match: "sysparm_query=",
        status: 200,
        body: { result: [{ sys_id: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6", number: "INC0010042" }] },
      },
      { match: "/api/now/table/incident/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6", status: 200, body: { result: {} } },
    ]);
    try {
      const result = await sender.send(
        "servicenow",
        {
          servicenow: {
            instanceUrl: "https://demo.service-now.com",
            username: "u",
            password: "p",
          },
        },
        makeNotification({ status: "resolved" }),
      );
      expect(result.success).toBe(true);
      expect(mock.calls[0].method).toBe("GET");
      // sysparm_query is URL-encoded: correlation_id%3Dfp-abc123
      expect(decodeURIComponent(mock.calls[0].url)).toContain("correlation_id=fp-abc123");
      const patch = mock.calls[1];
      expect(patch.method).toBe("PATCH");
      expect(patch.url).toContain("a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6");
      expect(patch.body.state).toBe("6");
      expect(patch.body.close_notes).toContain("recovered");
    } finally {
      mock.restore();
    }
  });

  it("succeeds (no-op) when resolving but no open incident exists", async () => {
    const mock = mockFetch([
      { match: "sysparm_query=", status: 200, body: { result: [] } },
    ]);
    try {
      const result = await sender.send(
        "servicenow",
        {
          servicenow: {
            instanceUrl: "https://demo.service-now.com",
            username: "u",
            password: "p",
          },
        },
        makeNotification({ status: "resolved" }),
      );
      expect(result.success).toBe(true);
      expect(mock.calls).toHaveLength(1);
    } finally {
      mock.restore();
    }
  });

  it("fails with clear error when credentials are missing", async () => {
    const result = await sender.send("servicenow", { servicenow: { instanceUrl: "", username: "", password: "" } }, makeNotification());
    expect(result.success).toBe(false);
    expect(result.error).toContain("required");
  });

  it("surfaces API errors from ServiceNow", async () => {
    const mock = mockFetch([
      { match: "/api/now/table/", status: 403, body: { error: "forbidden" } },
    ]);
    try {
      const result = await sender.send(
        "servicenow",
        {
          servicenow: {
            instanceUrl: "https://demo.service-now.com",
            username: "u",
            password: "p",
          },
        },
        makeNotification(),
      );
      expect(result.success).toBe(false);
      expect(result.error).toContain("403");
    } finally {
      mock.restore();
    }
  });
});

describe("NotificationSender — JIRA ITSM", () => {
  let sender: NotificationSender;

  beforeEach(() => {
    sender = new NotificationSender(configService);
  });

  it("creates an issue on firing with ADF description, priority and dedup label", async () => {
    const mock = mockFetch([
      { match: "/rest/api/3/issue", status: 201, body: { key: "OPS-123", id: "10001" } },
    ]);
    try {
      const result = await sender.send(
        "jira",
        {
          jira: {
            baseUrl: "https://acme.atlassian.net",
            email: "alerts@acme.com",
            apiToken: "tok",
            projectKey: "OPS",
            issueType: "Incident",
          },
        },
        makeNotification({ severity: "critical" }),
      );
      expect(result.success).toBe(true);
      const create = mock.calls[0];
      expect(create.method).toBe("POST");
      expect(create.url).toContain("https://acme.atlassian.net/rest/api/3/issue");
      expect(create.headers.Authorization).toBe(
        `Basic ${Buffer.from("alerts@acme.com:tok").toString("base64")}`,
      );
      expect(create.body.fields.project.key).toBe("OPS");
      expect(create.body.fields.issuetype.name).toBe("Incident");
      expect(create.body.fields.priority.id).toBe("1");
      expect(create.body.fields.labels).toContain("tfo-alert-fp-abc123");
      expect(create.body.fields.labels).toContain("tfo-severity-critical");
      // ADF description doc
      expect(create.body.fields.description.type).toBe("doc");
      expect(create.body.fields.description.content.length).toBeGreaterThan(2);
    } finally {
      mock.restore();
    }
  });

  it("resolves the open issue by dedup label + Done transition", async () => {
    const mock = mockFetch([
      {
        match: "/rest/api/3/search",
        status: 200,
        body: { issues: [{ key: "OPS-123", status: {} }] },
      },
      {
        match: "/transitions",
        status: 200,
        body: {
          transitions: [
            { id: "11", name: "In Progress" },
            { id: "31", name: "Done" },
          ],
        },
      },
      { match: "/rest/api/3/issue/OPS-123", status: 204, body: {} },
    ]);
    try {
      const result = await sender.send(
        "jira",
        {
          jira: {
            baseUrl: "https://acme.atlassian.net",
            email: "a@b.c",
            apiToken: "t",
            projectKey: "OPS",
          },
        },
        makeNotification({ status: "resolved" }),
      );
      expect(result.success).toBe(true);
      const search = mock.calls[0];
      expect(search.method).toBe("POST");
      expect(search.body.jql).toContain("tfo-alert-fp-abc123");
      const transitions = mock.calls.find((c) => c.method === "POST" && c.url.endsWith("/transitions"));
      expect(transitions?.body.transition.id).toBe("31");
    } finally {
      mock.restore();
    }
  });

  it("falls back to any done/closed transition when 'Done' is absent", async () => {
    const mock = mockFetch([
      { match: "/rest/api/3/search", status: 200, body: { issues: [{ key: "OPS-9" }] } },
      {
        match: "/transitions",
        status: 200,
        body: { transitions: [{ id: "41", name: "Closed" }] },
      },
      { match: "/rest/api/3/issue/OPS-9", status: 204, body: {} },
    ]);
    try {
      const result = await sender.send(
        "jira",
        {
          jira: {
            baseUrl: "https://acme.atlassian.net",
            email: "a@b.c",
            apiToken: "t",
            projectKey: "OPS",
          },
        },
        makeNotification({ status: "resolved" }),
      );
      expect(result.success).toBe(true);
      const post = mock.calls.find((c) => c.method === "POST" && c.url.endsWith("/transitions"));
      expect(post?.body.transition.id).toBe("41");
    } finally {
      mock.restore();
    }
  });

  it("no-op success when resolving but no open issue exists", async () => {
    const mock = mockFetch([
      { match: "/rest/api/3/search", status: 200, body: { issues: [] } },
    ]);
    try {
      const result = await sender.send(
        "jira",
        {
          jira: {
            baseUrl: "https://acme.atlassian.net",
            email: "a@b.c",
            apiToken: "t",
            projectKey: "OPS",
          },
        },
        makeNotification({ status: "resolved" }),
      );
      expect(result.success).toBe(true);
      expect(mock.calls).toHaveLength(1);
    } finally {
      mock.restore();
    }
  });

  it("fails with clear error when projectKey missing", async () => {
    const result = await sender.send(
      "jira",
      { jira: { baseUrl: "https://x.net", email: "a", apiToken: "t", projectKey: "" } },
      makeNotification(),
    );
    expect(result.success).toBe(false);
    expect(result.error).toContain("required");
  });

  it("maps severities to JIRA priority ids", async () => {
    const mock = mockFetch([{ match: "/rest/api/3/issue", status: 201, body: { key: "K" } }]);
    try {
      for (const [severity, id] of [
        ["critical", "1"],
        ["warning", "2"],
        ["info", "4"],
        ["whatever", "3"],
      ] as const) {
        await sender.send(
          "jira",
          {
            jira: {
              baseUrl: "https://acme.atlassian.net",
              email: "a@b.c",
              apiToken: "t",
              projectKey: "OPS",
            },
          },
          makeNotification({ severity }),
        );
        const last = mock.calls[mock.calls.length - 1];
        expect(last.body.fields.priority.id).toBe(id);
      }
    } finally {
      mock.restore();
    }
  });
});
