/** Columns of cost_data_daily_mv a breakdown may group by. */
export const COST_GROUP_BY_COLUMNS = [
  "day",
  "provider",
  "service_name",
  "service_category",
  "region",
  "pricing_model",
  "cloud_account_id",
] as const;
