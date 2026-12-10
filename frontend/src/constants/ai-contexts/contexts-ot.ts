import type { AiContextDef } from "./types";

export const otContexts = [
  { contextType: "ot-industrial", module: "ot", label: "OT Industrial Overview", icon: "mdi:factory", description: "Analyze OT/industrial environment health and operational status", enabled: true },
  { contextType: "ot-devices", module: "ot", label: "OT Devices", icon: "mdi:cog-transfer-outline", description: "Analyze industrial device (PLC/RTU/HMI) health and connectivity", enabled: true },
  { contextType: "ot-assets", module: "ot", label: "OT Assets", icon: "mdi:cube-scan", description: "Analyze OT asset inventory, criticality, and lifecycle", enabled: true },
  { contextType: "ot-tags", module: "ot", label: "OT Tag Browser", icon: "mdi:tag-multiple-outline", description: "Analyze industrial tag values, quality, and trends", enabled: true },
  { contextType: "ot-alarms", module: "ot", label: "OT Alarm Console", icon: "mdi:alarm-light-outline", description: "Analyze OT alarms, acknowledgement, and flood conditions", enabled: true },
  { contextType: "ot-purdue", module: "ot", label: "OT Purdue Map", icon: "mdi:sitemap-outline", description: "Analyze Purdue-model network segmentation and zone boundaries", enabled: true },
] as const satisfies readonly AiContextDef[];
