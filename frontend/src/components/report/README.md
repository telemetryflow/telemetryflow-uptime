# Report Detail Components

Reusable components and utilities for building report detail pages with consistent design.

## Components

### 1. ReportMetricsSection
Displays metrics in MiniChartCard format.

**Usage:**
```vue
<ReportMetricsSection :metrics="section.metrics" />
```

**Props:**
- `metrics: ReportMetric[]` - Array of metric objects
- `title?: string` - Optional section title (default: 'Metrics')

**Features:**
- Auto-detects icon based on metric label (cpu, memory, disk, network, etc.)
- Supports status-based styling (good, warning, critical)
- Uses MiniChartCard component for consistent design

---

### 2. ReportChartsSection
Displays charts using MiniChartCard with full controls.

**Usage:**
```vue
<ReportChartsSection :charts="section.charts" />
```

**Props:**
- `charts: ReportChartData[]` - Array of chart objects
- `title?: string` - Optional section title (default: 'Charts')

**Features:**
- Auto-transforms data to proper format `[number, number][]`
- Supports line, area, and bar chart types
- Default chart type based on data (bar for bar charts, line for others)
- Built-in zoom modal
- Chart type toggle buttons (line, area, bar)

---

### 3. ReportTablesSection
Displays multiple tables with search, sort, and export.

**Usage:**
```vue
<ReportTablesSection :tables="section.tables" />
```

**Props:**
- `tables: ReportTableData[]` - Array of table objects
- `title?: string` - Optional section title (default: 'Tables')
- `defaultExpanded?: boolean` - Tables expanded by default (default: true)

**Features:**
- Collapse/expand toggle per table
- Search functionality per table
- Sortable columns (auto-detects number vs string)
- CSV/JSON export per table
- Pagination with size picker (10, 20, 50, 100)
- Row count badge (filtered / total)

---

### 4. ReportDataTable
Individual table component with full functionality.

**Usage:**
```vue
<ReportDataTable 
  :table="tableData" 
  :table-index="0" 
  :default-expanded="true" 
/>
```

**Props:**
- `table: ReportTableData` - Table data object
- `tableIndex: number` - Unique index for state management
- `defaultExpanded?: boolean` - Expanded by default (default: true)

**Features:**
- All features from ReportTablesSection
- Can be used standalone for single table display

---

## Composables

### useReportDetailTable()
Manages table state and operations.

**Usage:**
```ts
import { useReportDetailTable } from '@/composables/useReportDetail';

const {
  tableExpanded,
  tableSearch,
  buildTableColumns,
  getFilteredTableData,
  exportTableToCSV,
  exportTableToJSON,
  toggleTableExpanded,
  initializeTable,
} = useReportDetailTable();
```

**Returns:**
- `tableExpanded: Ref<Record<number, boolean>>` - Expanded state per table
- `tableSearch: Ref<Record<number, string>>` - Search query per table
- `buildTableColumns(table)` - Build columns with sorter
- `getFilteredTableData(table, index)` - Get filtered data
- `exportTableToCSV(table, index, filename?)` - Export to CSV
- `exportTableToJSON(table, index, filename?)` - Export to JSON
- `toggleTableExpanded(index)` - Toggle expanded state
- `initializeTable(index)` - Initialize table state

---

### useReportDetailChart()
Manages chart view mode state.

**Usage:**
```ts
import { useReportDetailChart } from '@/composables/useReportDetail';

const {
  chartViewMode,
  setChartViewMode,
  getChartViewMode,
} = useReportDetailChart();
```

**Returns:**
- `chartViewMode: Ref<Record<number, 'line' | 'area' | 'bar' | 'table'>>` - View mode per chart
- `setChartViewMode(index, mode)` - Set chart view mode
- `getChartViewMode(index)` - Get chart view mode (default: 'line')

---

### reportDetailUtils
Utility functions for formatting and data transformation.

**Usage:**
```ts
import { reportDetailUtils } from '@/composables/useReportDetail';

// Format execution time
const time = reportDetailUtils.formatExecutionTime(1500); // "1.50s"

// Get trend icon
const icon = reportDetailUtils.getTrendIcon(5); // "carbon:arrow-up"

// Get trend color
const color = reportDetailUtils.getTrendColor(-3); // "#ef4444"

// Format datetime
const dt = reportDetailUtils.formatDateTime("2024-01-01T12:00:00Z"); 
// "2024-01-01 12:00:00"

// Transform chart data
const data = reportDetailUtils.transformChartData([[1, 2], [3, 4]]);
// [[1, 2], [3, 4]] as [number, number][]

// Get last chart value
const value = reportDetailUtils.getLastChartValue(series); // "42"
```

**Available Functions:**
- `formatExecutionTime(ms)` - Format milliseconds to readable time
- `getTrendIcon(trend)` - Get icon based on trend direction
- `getTrendColor(trend)` - Get color based on trend direction
- `formatDateTime(dateStr)` - Format ISO date to YYYY-MM-DD HH:mm:ss
- `transformChartData(data)` - Transform to `[number, number][]` format
- `getLastChartValue(series)` - Get last value from chart series

---

## Complete Example

```vue
<script setup lang="ts">
import { computed } from 'vue';
import { 
  ReportMetricsSection, 
  ReportChartsSection, 
  ReportTablesSection 
} from '@/components/report';
import { reportDetailUtils } from '@/composables/useReportDetail';

const execution = computed(() => store.currentExecution);
</script>

<template>
  <div class="report-detail">
    <!-- Header with execution time -->
    <div class="header">
      <h2>{{ execution.reportName }}</h2>
      <span>{{ reportDetailUtils.formatExecutionTime(execution.executionTimeMs) }}</span>
    </div>

    <!-- Report sections -->
    <div v-for="section in execution.result.sections" :key="section.title">
      <n-card :title="section.title">
        <!-- Metrics -->
        <ReportMetricsSection :metrics="section.metrics" />
        
        <!-- Charts -->
        <ReportChartsSection :charts="section.charts" />
        
        <!-- Tables -->
        <ReportTablesSection :tables="section.tables" />
      </n-card>
    </div>
  </div>
</template>
```

---

## Design Standards

All components follow these standards:

1. **Consistent Styling**
   - Uses `tfo-datatable` class for tables
   - Standard section headers with collapse toggle
   - Consistent padding and spacing (12px section-content)
   - Border colors from theme variables

2. **Functionality**
   - Search with real-time filtering
   - Sortable columns (click header)
   - CSV/JSON export
   - Pagination with size picker
   - Collapse/expand sections

3. **Accessibility**
   - Proper ARIA labels
   - Keyboard navigation support
   - Clear visual feedback

4. **Performance**
   - Lazy rendering with v-show
   - Efficient filtering and sorting
   - Minimal re-renders

---

## Migration Guide

### Before (Manual Implementation)
```vue
<div v-if="section.tables">
  <div v-for="table in section.tables">
    <!-- 100+ lines of manual table code -->
  </div>
</div>
```

### After (Using Components)
```vue
<ReportTablesSection :tables="section.tables" />
```

**Benefits:**
- 90% less code
- Consistent design across all reports
- Built-in search, sort, export
- Easy to maintain and update
- Type-safe with TypeScript
