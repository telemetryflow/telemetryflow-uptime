// tableConfig — GLOBAL datatable pagination defaults. Single source of truth so
// every table (TfoDataTable, registry tables, raw NDataTable) offers the same
// page-size options. Import instead of hardcoding the array:
//   import { TFO_PAGE_SIZES, TFO_DEFAULT_PAGE_SIZE } from '@/platform'

/** Standard page-size options for ALL datatables (max 10 000 rows). */
export const TFO_PAGE_SIZES: readonly number[] = [
  10, 20, 50, 100, 200, 500, 1000, 10000,
]

/** Default rows-per-page when a table doesn't specify one. */
export const TFO_DEFAULT_PAGE_SIZE = 20
