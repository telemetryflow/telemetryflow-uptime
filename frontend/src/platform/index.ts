// Platform component exports
export { default as TfoBadge } from './components/badges/TfoBadge.vue'
export { default as TfoSeverityChip } from './components/badges/TfoSeverityChip.vue'
export { default as TfoButton } from './components/buttons/TfoButton.vue'
export { default as TfoCard } from './components/cards/TfoCard.vue'
export { default as TfoSectionCard } from './components/cards/TfoSectionCard.vue'
export { default as TfoStatCard } from './components/cards/TfoStatCard.vue'
export { default as TfoStatCardClassic } from './components/cards/TfoStatCardClassic.vue'
export { default as TfoStatCardClassicSmall } from './components/cards/TfoStatCardClassicSmall.vue'
// Stat-card theme + background-graph (feature flag) config
export {
  STAT_CARD_THEMES,
  STAT_CARD_THEME_LABELS,
  STAT_CARD_GRAPHS,
  STAT_CARD_FEATURE_GRAPH,
  graphForFeature,
  setStatCardTheme,
  useStatCardTheme,
  setStatCardGraph,
  useStatCardGraph,
  setStatCardBackgroundEnabled,
  type StatCardTheme,
  type StatCardGraph,
} from './components/cards/statCardTheme'
export {
  resolveTone,
  STATUS_TONES,
  SEVERITY_TONES,
  PRIORITY_TONES,
  LOG_LEVEL_TONES,
  PALETTE_TONES,
  PALETTE_KEYS,
  type StatusKey,
  type SeverityKey,
  type PriorityKey,
  type LogLevelKey,
  type PaletteKey,
} from './components/cards/statCardTone'
export { default as TfoChart } from './components/charts/TfoChart.vue'
// Reusable alert/incident chart builders (usable from ANY module)
export { buildAlertTrendOption, buildAlertMarkLine, buildAlertMarkPoints } from './components/charts/useAlertAnnotations'
export type { AlertTrendOptions } from './components/charts/useAlertAnnotations'
export { default as TfoChartPanel } from './components/charts/TfoChartPanel.vue'
export { default as TfoMiniGraph } from './components/charts/TfoMiniGraph.vue'
export { default as TfoTinyGraph } from './components/charts/TfoTinyGraph.vue'
export { default as TfoChartToolbar } from './components/charts/TfoChartToolbar.vue'
export { default as TfoChartTypeToggle } from './components/charts/TfoChartTypeToggle.vue'
export { default as TfoChartZoomModal } from './components/charts/TfoChartZoomModal.vue'
export { default as TfoAlertChannelsModal } from './components/charts/TfoAlertChannelsModal.vue'
export { default as TfoRegistryGraph } from './components/charts/TfoRegistryGraph.vue'
export { default as TfoGauge } from './components/charts/TfoGauge.vue'
export { default as TfoTraceWaterfall } from './components/charts/TfoTraceWaterfall.vue'
export { default as TfoTraceFlamegraph } from './components/charts/TfoTraceFlamegraph.vue'
export { default as TfoQueryEditor } from './components/charts/TfoQueryEditor.vue'
export { default as TfoSparkline } from './components/charts/TfoSparkline.vue'
export { default as TfoVolumeBars } from './components/charts/TfoVolumeBars.vue'
export { default as TfoTrendGraph } from './components/charts/TfoTrendGraph.vue'
export { default as TfoHealthDonut } from './components/charts/TfoHealthDonut.vue'
export { default as TfoTopListCard } from './components/data/TfoTopListCard.vue'
export { default as TfoHexHostMap } from './components/data/TfoHexHostMap.vue'
export type { HexHost, HexHostBar, HexHostMeta, HexHostMetric } from './components/data/TfoHexHostMap.vue'
export { default as TfoHexGroupGrid } from './components/data/TfoHexGroupGrid.vue'
export type { HexGroup } from './components/data/TfoHexGroupGrid.vue'
export { default as TfoHexViewPanel } from './components/data/TfoHexViewPanel.vue'
// Legacy node-graph variants — superseded by the canonical TfoGraphNode
// (APM-TRACES standard with Layered/Force/Grid tab rails). Kept + exported per
// the TFO rule (never delete a Tfo* component); build new surfaces on TfoGraphNode.
// deprecated: use TfoGraphNode
export { default as TfoServiceNodeGraph } from './components/data/TfoServiceNodeGraph.vue'
// deprecated: use TfoGraphNode
export { default as TfoClassicNodeGraph } from './components/data/TfoClassicNodeGraph.vue'
export { default as TfoHealthGrid } from './components/data/TfoHealthGrid.vue'
export type { HealthGridTile, HealthGridStatus } from './components/data/TfoHealthGrid.vue'
export { default as TfoTreeNav } from './components/navigation/TfoTreeNav.vue'
export type { TreeNavNode, TreeNavStatus } from './components/navigation/TfoTreeNav.vue'
// ── Canonical node-graph (APM-TRACES standard: Layered/Force/Grid tab rails) ──
export { default as TfoGraphNode } from './components/graphs/TfoGraphNode.vue'
export type { GraphNodeTab, GraphLegendItem } from './components/graphs/TfoGraphNode.vue'
// Legacy force-only node graph, kept as the classic variant (deprecated: use TfoGraphNode).
export { default as TfoNodeGraph } from './components/graphs/TfoNodeGraph.vue'
export { default as TfoNodeGraphClassic } from './components/graphs/TfoNodeGraph.vue'
export type {
  NodeGraphNode,
  NodeGraphEdge,
  NodeStatus,
  LayoutMode as NodeGraphLayoutMode,
} from './components/graphs/nodeGraphRenderer'
export { default as TfoTooltip } from './components/overlays/TfoTooltip.vue'
export type { TfoTooltipRow } from './components/overlays/TfoTooltip.vue'
export { default as TfoKeyValueGrid } from './components/data/TfoKeyValueGrid.vue'
export type { KeyValueItem } from './components/data/TfoKeyValueGrid.vue'
export { default as TfoUsageMeter } from './components/data/TfoUsageMeter.vue'
export type { UsageMeterItem } from './components/data/TfoUsageMeter.vue'
export { default as TfoCorrelationMatrix } from './components/data/TfoCorrelationMatrix.vue'
export type { CorrelationMatrixSignal, CorrelationMatrixCell } from './components/data/TfoCorrelationMatrix.vue'
export { default as TfoModelLabel } from './components/data/TfoModelLabel.vue'
export { default as TfoDataGridCard } from './components/data/TfoDataGridCard.vue'
export type { GridCardAction, GridCardFooterInfo } from './components/data/TfoDataGridCard.vue'
export { default as TfoHistoryTimeline } from './components/data/TfoHistoryTimeline.vue'
export type { HistoryEntry, HistoryBadge, HistoryStatus } from './components/data/TfoHistoryTimeline.vue'
export { default as TfoHistoryTimelineEvents } from './components/data/TfoHistoryTimelineEvents.vue'
export type { TimelineEvent, TimelineEventStatus } from './components/data/TfoHistoryTimelineEvents.vue'
export { default as TfoSeverityBanner } from './components/feedback/TfoSeverityBanner.vue'
export { default as TfoLinkTileCard } from './components/navigation/TfoLinkTileCard.vue'
export { default as TfoCommandPalette } from './components/command-palette/TfoCommandPalette.vue'
export { default as TfoEmptyState } from './components/empty-state/TfoEmptyState.vue'
export { default as TfoIcon } from './components/icons/TfoIcon.vue'
export { default as TfoCodeInput } from './components/inputs/TfoCodeInput.vue'
export { default as TfoInput } from './components/inputs/TfoInput.vue'
export { default as TfoTextInput } from './components/inputs/TfoTextInput.vue'
export { default as TfoForm } from './components/inputs/TfoForm.vue'
export { default as TfoFormItem } from './components/inputs/TfoFormItem.vue'
export { default as TfoSelect } from './components/inputs/TfoSelect.vue'
export { default as TfoTextarea } from './components/inputs/TfoTextarea.vue'
export { default as TfoPromptComposer } from './components/inputs/TfoPromptComposer.vue'
export { default as TfoDatePicker } from './components/inputs/TfoDatePicker.vue'
export { default as TfoInputNumber } from './components/inputs/TfoInputNumber.vue'
export { default as TfoSwitch } from './components/inputs/TfoSwitch.vue'
export { default as TfoCheckbox } from './components/inputs/TfoCheckbox.vue'
export { default as TfoRadioGroup } from './components/inputs/TfoRadioGroup.vue'
export { default as TfoDivider } from './components/layout/TfoDivider.vue'
export { default as TfoSpace } from './components/layout/TfoSpace.vue'
export { default as TfoGrid } from './components/layout/TfoGrid.vue'
export { default as TfoGridItem } from './components/layout/TfoGridItem.vue'
export { default as TfoSegmentedControl } from './components/inputs/TfoSegmentedControl.vue'
export type { TfoSegmentOption } from './components/inputs/TfoSegmentedControl.vue'
export { default as TfoPageHeader } from './components/layout/TfoPageHeader.vue'
export { default as TfoSidebarLayout } from './components/layout/TfoSidebarLayout.vue'
export { default as TfoLoader } from './components/loader/TfoLoader.vue'
export { default as TfoSpinner } from './components/loader/TfoSpinner.vue'
export { default as TfoLogo } from './components/logo/TfoLogo.vue'
export { default as TfoSidebar } from './components/navigation/TfoSidebar.vue'
export { default as TfoTopbar } from './components/navigation/TfoTopbar.vue'
export { default as TfoDetailPanel } from './components/overlays/TfoDetailPanel.vue'
export { default as TfoModal } from './components/overlays/TfoModal.vue'
export { default as TfoDataTable } from './components/tables/TfoDataTable.vue'
export { default as TfoKeyValueTable } from './components/tables/TfoKeyValueTable.vue'
export { default as TfoKeyValueColor } from './components/tables/TfoKeyValueColor.vue'
export type { ColorKeyValueRow } from './components/tables/TfoKeyValueColor.vue'
export { default as TfoTableActions } from './components/tables/TfoTableActions.vue'
export { default as TfoTableActionMenu } from './components/tables/TfoTableActionMenu.vue'
export type { TableActionItem } from './components/tables/TfoTableActionMenu.vue'
export {
  createActionColumn,
  type RowAction,
  type ActionColumnOptions,
} from './components/tables/createActionColumn'
export { timeCell } from './components/tables/tableCells'
export { TFO_PAGE_SIZES, TFO_DEFAULT_PAGE_SIZE } from './components/tables/tableConfig'
export { default as TfoTableTitleCell } from './components/tables/TfoTableTitleCell.vue'
export { default as TfoTableHeaderCell } from './components/tables/TfoTableHeaderCell.vue'
export { default as TfoFilterSection } from './components/filters/TfoFilterSection.vue'
export { default as TfoFilterPanel } from './components/filters/TfoFilterPanel.vue'
export { default as TfoFacetSidebar } from './components/filters/TfoFacetSidebar.vue'
export type { TfoFacetGroup } from './components/filters/TfoFacetSidebar.vue'
export { default as TfoSearchPanel } from './components/filters/TfoSearchPanel.vue'
export { default as TfoCountBadge } from './components/badges/TfoCountBadge.vue'
export { default as TfoTimeRangePicker } from './components/time-picker/TfoTimeRangePicker.vue'
export { default as TfoTour } from './components/tour/TfoTour.vue'
export { default as TfoSsoButton } from './components/auth/TfoSsoButton.vue'
export { default as TfoVerticalTabs } from './components/tabs/TfoVerticalTabs.vue'
export { default as TfoWorkspaceTabs } from './components/tabs/TfoWorkspaceTabs.vue'
export { default as TfoEvents } from './components/detail/TfoEvents.vue'
export { default as TfoLabels } from './components/detail/TfoLabels.vue'
export { default as TfoRawJson } from './components/detail/TfoRawJson.vue'
export { default as TfoRawJsonSection } from './components/detail/TfoRawJsonSection.vue'
export { default as TfoSectionLabel } from './components/detail/TfoSectionLabel.vue'
export { default as TfoDescBox } from './components/detail/TfoDescBox.vue'
export { default as TfoQueryViewer } from './components/detail/TfoQueryViewer.vue'
export { default as TfoMarkdownView } from './components/detail/TfoMarkdownView.vue'
export { sqlBeautify } from './utils/sqlBeautify'

// Store exports
export * from './stores/auth'
export * from './stores/hover-sync'
export * from './stores/layout'
export * from './stores/time-range'
export * from './stores/tour'

// Composable exports
export * from './composables/useBreakpoint'
export * from './composables/useLiveData'
export * from './composables/useTfoFormat'

// Navigation exports
export * from './navigation/nav-manifest'
export * from './navigation/useNavigation'

// Icon exports
export * from './icons/icon-constants'
export * from './icons/icon-svg'

// i18n
export * from './i18n/index'

// Chart utilities
export * from './charts/chart-colors'
export * from './charts/echarts-setup'

// Naive UI theme overrides
export * from './styles/naive-theme'
export { default as TfoShortcutTabs } from './components/navigation/TfoShortcutTabs.vue'
export type { ShortcutTab } from './components/navigation/TfoShortcutTabs.vue'
export { default as TfoStepper } from './components/navigation/TfoStepper.vue'
