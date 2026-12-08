export interface DailyMetric {
  date: string;
  [key: string]: number | string;
}

export interface SheetData {
  headers: string[];
  rows: DailyMetric[];
  categories: string[];
}

export interface InsightRequest {
  data: DailyMetric[];
  context: string;
}

export enum ChartType {
  AREA = 'AREA',
  BAR = 'BAR',
  COMPOSED = 'COMPOSED'
}
