import type { DatabaseInstance } from "@/types/db-monitoring-inventory";

export interface CodeSnippet {
  label: string;
  language: string;
  code: string;
  description?: string;
}

export interface SetupGuideStep {
  title: string;
  description: string;
  snippets?: CodeSnippet[];
  warning?: string;
}

export interface SetupGuide {
  intro: string;
  steps: SetupGuideStep[];
}

export interface GuideContext {
  instance: DatabaseInstance;
  isCloudProvider: boolean;
  dbTypeLabel: string;
}

export type GuideBuilder = (ctx: GuideContext) => SetupGuide;
