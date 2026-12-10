import type { GuideBuilder } from "./types";

export const buildUnknownGuide: GuideBuilder = ({ dbTypeLabel }) => ({
  intro: `Integration guide for ${dbTypeLabel} is not yet available. Please contact support for setup instructions.`,
  steps: [],
});
