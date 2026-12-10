import type { AiContextDef } from "./types";

export const aiContexts = [
  { contextType: "ai-agents", module: "ai", label: "AI Agents", icon: "mdi:robot-outline", description: "Analyze AI agent configuration, runs, and automation outcomes", enabled: true, aliases: "ai agent automation assistant" },
  // navIcon differs from the icon→i-mdi-* derivation (kept from the legacy getContextIcon map).
] as const satisfies readonly AiContextDef[];
