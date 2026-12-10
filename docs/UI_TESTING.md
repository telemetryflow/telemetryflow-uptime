# UI Testing — Visual Walkthrough

A visual walkthrough of the **TelemetryFlow Uptime** frontend, captured against a
live build of the app. Use this page to review the core surfaces at a glance and as
the reference set for visual-regression checks.

> **Captured:** 2026-12-10 · **Version:** v2.6.0 · **Viewport:** 1440×900 (2× DPR) ·
> **Browser:** Chromium (system Chrome) via Playwright.
>
> These shots were taken with the frontend's built-in **demo data mode**
> (`TELEMETRYFLOW_USE_MOCK=true`), so the numbers and monitors shown are
> representative sample data, not a production tenant. The layout, navigation,
> components and styling are exactly what ships.

---

## 1. Login

The sign-in surface: split-panel layout with the product pitch on the left and the
credential form on the right. Backs the **5-tier RBAC** IAM (Super Admin →
Administrator → Developer → Viewer → Demo), with MFA and SSO-ready hooks.

![TelemetryFlow Uptime — Login](screenshots/01-login.png)

---

## 2. Uptime Monitoring

The default landing page. A mandatory stat-panel row summarises the fleet (Total /
Up / Down / Degraded / Paused monitors, 24 h average uptime, average response time,
active monitors and SSL-expiry roll-ups), followed by the filter bar and the
**Availability Overview** with slowest-monitor ranking.

![TelemetryFlow Uptime — Uptime Monitoring dashboard](screenshots/02-uptime.png)

---

## 3. Status Pages (admin)

The authenticated management surface for branded public status pages: counts for
total / operational / degraded / outage pages, public vs. private visibility,
active incidents and attached monitors, with a **Pages by Status** chart and
create/manage controls.

![TelemetryFlow Uptime — Status Pages admin](screenshots/03-status-page.png)

---

## 4. Public Status Page

The unauthenticated, customer-facing page served at `/status/:slug` (blank layout —
no app chrome). Shows the overall operational banner, rolling uptime percentage,
per-service uptime bars and a **Subscribe to Updates** call-to-action.

![TelemetryFlow Uptime — Public status page](screenshots/04-status-page-public.png)

---

## How these were captured

The app runs as the standard Docker stack (`docker compose --profile core up -d`);
the frontend is served at <http://localhost:8080>. Screenshots are driven with
Playwright against the running container:

1. The container's runtime config is overridden to enable demo-data mode
   (`TELEMETRYFLOW_USE_MOCK=true`) — no database seed or backend data is required.
2. Sign in on `/login` (mock auth), then navigate to each route:
   - Uptime — `/synthetic/uptime`
   - Status Pages (admin) — `/synthetic/status-page`
   - Public status page — `/status/telemetryflow`
3. Capture each at 1440×900 @ 2× device-pixel-ratio.

To refresh this set, re-run the capture against a running stack and overwrite the
PNGs in [`docs/screenshots/`](screenshots/).
