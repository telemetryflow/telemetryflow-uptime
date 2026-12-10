// =============================================================================
// ECharts Setup — registers all chart types, renderers, and components needed
// by TfoChart, TfoSparkline, and TfoGauge.
//
// vue-echarts 8.x requires explicit registration (unlike v7 which auto-loaded
// the full echarts bundle). This file mirrors v1's pattern:
//   frontend/src/components/charts/TimeSeriesChart.vue lines 4-13
//
// Import this ONCE in main.ts before the app mounts.
// =============================================================================

import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'

// Chart types
import {
  LineChart,
  BarChart,
  PieChart,
  GaugeChart,
  ScatterChart,
  HeatmapChart,
  GraphChart,
  FunnelChart,
  TreemapChart,
  SunburstChart,
  RadarChart,
  SankeyChart,
} from 'echarts/charts'
// NOTE on the remaining requested "compatibilities":
//  • Funnel — already registered above (FunnelChart).
//  • "Chord style" — ECharts has no dedicated Chord series; chord-style diagrams
//    are built with GraphChart using a circular layout (already registered).
//  • "graph-label-overlap" — that example is GraphChart + `labelLayout:
//    { hideOverlap: true }` on the series; label layout is part of core, so no
//    extra module registration is needed beyond GraphChart (already registered).

// Components
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkPointComponent,
  VisualMapComponent,
  AriaComponent,
  DatasetComponent,
  GraphicComponent,
  ToolboxComponent,
  BrushComponent,
  // RadarComponent provides the radar (polar-spoke) coordinate system that
  // RadarChart renders onto — the chart alone is not enough.
  RadarComponent,
} from 'echarts/components'

let registered = false

export function setupECharts() {
  if (registered) return
  registered = true

  use([
    // Renderer
    CanvasRenderer,
    // Charts
    LineChart,
    BarChart,
    PieChart,
    GaugeChart,
    ScatterChart,
    HeatmapChart,
    GraphChart,
    FunnelChart,
    TreemapChart,
    SunburstChart,
    RadarChart,
    SankeyChart,
    // Components
    TitleComponent,
    TooltipComponent,
    LegendComponent,
    GridComponent,
    DataZoomComponent,
    MarkLineComponent,
    MarkPointComponent,
    VisualMapComponent,
    AriaComponent,
    DatasetComponent,
    GraphicComponent,
    ToolboxComponent,
    // BrushComponent powers the drag-to-select-time (Grafana-style time zoom)
    // in TfoChart — the lineX brush band over the plot area.
    BrushComponent,
    RadarComponent,
  ])
}
