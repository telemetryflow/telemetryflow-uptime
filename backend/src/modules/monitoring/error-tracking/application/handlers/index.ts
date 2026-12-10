import { ListIssuesHandler } from "./ListIssues.handler";
import { GetIssueHandler } from "./GetIssue.handler";
import { GetIssueEventsHandler } from "./GetIssueEvents.handler";
import { GetIssueActivityHandler } from "./GetIssueActivity.handler";
import { UpdateIssueHandler } from "./UpdateIssue.handler";
import { MergeIssuesHandler } from "./MergeIssues.handler";
import { UnmergeIssueHandler } from "./UnmergeIssue.handler";
import { AddIssueCommentHandler } from "./AddIssueComment.handler";
import { ListReleasesHandler } from "./ListReleases.handler";
import { GetReleaseHandler } from "./GetRelease.handler";
import { GetSentryIntegrationHandler } from "./GetSentryIntegration.handler";
import { UpsertSentryIntegrationHandler } from "./UpsertSentryIntegration.handler";
import { LinkSentryIssueHandler } from "./LinkSentryIssue.handler";
import { ListArtifactsHandler } from "./ListArtifacts.handler";
import { UploadArtifactHandler } from "./UploadArtifact.handler";
import { GetIssueAiSummaryHandler } from "./GetIssueAiSummary.handler";
import { GenerateIssueAiSummaryHandler } from "./GenerateIssueAiSummary.handler";

export const QueryHandlers = [
  ListIssuesHandler,
  GetIssueHandler,
  GetIssueEventsHandler,
  GetIssueActivityHandler,
  ListReleasesHandler,
  GetReleaseHandler,
  GetSentryIntegrationHandler,
  ListArtifactsHandler,
  GetIssueAiSummaryHandler,
];

export const CommandHandlers = [
  UpdateIssueHandler,
  MergeIssuesHandler,
  UnmergeIssueHandler,
  AddIssueCommentHandler,
  UpsertSentryIntegrationHandler,
  LinkSentryIssueHandler,
  UploadArtifactHandler,
  GenerateIssueAiSummaryHandler,
];

export const ErrorTrackingHandlers = [...QueryHandlers, ...CommandHandlers];

export {
  ListIssuesHandler,
  GetIssueHandler,
  GetIssueEventsHandler,
  GetIssueActivityHandler,
  UpdateIssueHandler,
  MergeIssuesHandler,
  UnmergeIssueHandler,
  AddIssueCommentHandler,
  ListReleasesHandler,
  GetReleaseHandler,
  GetSentryIntegrationHandler,
  UpsertSentryIntegrationHandler,
  LinkSentryIssueHandler,
  ListArtifactsHandler,
  UploadArtifactHandler,
  GetIssueAiSummaryHandler,
  GenerateIssueAiSummaryHandler,
};
