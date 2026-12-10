import type { AiContextDef } from "./types";

// Real User Monitoring — browser telemetry surfaces under /signals/rum.
export const rumContexts = [
  { contextType: "rum-overview", module: "rum", label: "RUM Overview", icon: "carbon:user-multiple", description: "Real-user experience snapshot: traffic, Core Web Vitals, error rate, and top pages", enabled: true, aliases: "rum real user monitoring browser web vitals overview traffic sessions" },
  { contextType: "rum-sessions", module: "rum", label: "RUM Sessions", icon: "carbon:events", description: "Analyze real-user sessions: volume, duration, depth, bounce, and user journeys", enabled: true, aliases: "rum real user session journey bounce duration browser device" },
  { contextType: "rum-performance", module: "rum", label: "RUM Performance", icon: "carbon:meter-alt", description: "Analyze Core Web Vitals (LCP, INP, CLS, FCP, TTFB) distributions per page, browser, and device", enabled: true, aliases: "rum real user performance web vitals lcp inp cls fcp ttfb page speed" },
  { contextType: "rum-errors", module: "rum", label: "RUM Errors", icon: "carbon:debug", description: "Analyze browser JavaScript errors: frequency, impacted users, stacks, and affected pages", enabled: true, aliases: "rum real user error javascript js exception crash browser" },
  { contextType: "rum-resources", module: "rum", label: "RUM Resources", icon: "carbon:load-balancer-application", description: "Analyze browser resource & fetch/XHR timing: slow/heavy resources, third-party cost, and impact on vitals", enabled: true, aliases: "rum real user resource timing fetch xhr asset third-party load" },
] as const satisfies readonly AiContextDef[];
