import { DashboardLayoutType } from "../../domain";
import { DashboardTemplate, TemplateCategory } from "./base.template";

/**
 * Custom Dashboard Templates
 */
export const customTemplates: DashboardTemplate[] = [
  // Blank Canvas
  {
    id: "blank",
    name: "Blank Dashboard",
    description: "Start with a blank canvas and build your own dashboard",
    category: TemplateCategory.CUSTOM,
    tags: ["blank", "empty", "custom", "scratch"],
    layout: { type: DashboardLayoutType.GRID, columns: 24 },
    widgets: [],
    variables: [],
    timeRange: { from: "now-1h", to: "now" },
    refreshInterval: 0,
  },
];
