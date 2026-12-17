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

## Two panel states

Every authenticated page is captured in **two versions**, in separate folders:

| State | Folder | Sidebar |
| ----- | ------ | ------- |
| Panel shown | [`screenshots/panel-expanded/`](../screenshots/panel-expanded/) | Full labelled navigation rail |
| Panel hidden | [`screenshots/panel-hidden/`](../screenshots/panel-hidden/) | Collapsed 64 px icon rail (content full-width) |

The Login and Public Status Page use a blank layout (no sidebar), so their two
versions are identical. Uniform README thumbnails live in
[`screenshots/thumbs/`](../screenshots/thumbs/).

---

## 1. Login

The sign-in surface: split-panel layout with the product pitch on the left and the
credential form on the right. Backs the **5-tier RBAC** IAM (Super Admin →
Administrator → Developer → Viewer → Demo), with MFA and SSO-ready hooks.

![TelemetryFlow Uptime — Login](../screenshots/panel-expanded/01-login.png)

---

## 2. Uptime Monitoring

The default landing page. A mandatory stat-panel row summarises the fleet (Total /
Up / Down / Degraded / Paused monitors, 24 h average uptime, average response time,
active monitors and SSL-expiry roll-ups), followed by the filter bar, the
**Availability Overview** with slowest-monitor ranking, and the **Uptime & SSL
Trends** charts (response time per URL + SSL days remaining per URL) above the
monitors table.

### Panel shown

![TelemetryFlow Uptime — Uptime Monitoring (panel shown)](../screenshots/panel-expanded/02-uptime.png)

### Panel hidden

Collapsed 64 px icon rail — content runs full-width.

![TelemetryFlow Uptime — Uptime Monitoring (panel hidden)](../screenshots/panel-hidden/02-uptime.png)

---

## 3. Status Pages (admin)

The authenticated management surface for branded public status pages: counts for
total / operational / degraded / outage pages, public vs. private visibility,
active incidents and attached monitors, with a **Pages by Status** chart and
create/manage controls.

### Panel shown

![TelemetryFlow Uptime — Status Pages admin (panel shown)](../screenshots/panel-expanded/03-status-page.png)

### Panel hidden

![TelemetryFlow Uptime — Status Pages admin (panel hidden)](../screenshots/panel-hidden/03-status-page.png)

---

## 4. Public Status Page

The unauthenticated, customer-facing page served at `/status/:slug` (blank layout —
no app chrome). Shows the overall operational banner, rolling uptime percentage,
per-service uptime bars and a **Subscribe to Updates** call-to-action.

![TelemetryFlow Uptime — Public status page](../screenshots/panel-expanded/04-status-page-public.png)

---

## How these were captured

The app runs as the standard Docker stack (`docker compose --profile core up -d`)
or the Vite dev server, and the frontend is driven with Playwright in demo-data
mode — no database seed or backend data is required.

```mermaid
flowchart LR
    A["docker compose --profile core up -d<br/>or Vite dev server"] --> B["Playwright + system Chrome"]
    B --> C["Force demo mode<br/>TELEMETRYFLOW_USE_MOCK=true"]
    C --> D["Sign in on /login (mock auth)"]
    D --> E["Visit each route"]
    E --> F["/synthetic/uptime"]
    E --> G["/synthetic/status-page"]
    E --> H["/status/telemetryflow"]
    F --> I["Full-page capture<br/>panel shown + hidden"]
    G --> I
    H --> I
    I --> J["screenshots/panel-expanded/<br/>screenshots/panel-hidden/<br/>screenshots/thumbs/"]
```

To refresh this set, re-run the capture against a running stack and overwrite the
PNGs in the folders above.
