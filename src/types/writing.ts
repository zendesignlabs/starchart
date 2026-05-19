export type ChartContextSource = "person" | "new_chart" | "current_transits"

export interface ChartContextPerson {
  id: string
  source: "person"
  personId: string
  personName: string
  chartDataAt?: string | null
}

export interface ChartContextNewChart {
  id: string
  source: "new_chart"
  label: string
  birthDatetime: string
  birthTimezone: string
  birthLat: number
  birthLng: number
  birthPlace: string
  chartData: unknown | null
}

export interface ChartContextCurrentTransits {
  id: string
  source: "current_transits"
  snapshotDatetime: string
  locationLat: number
  locationLng: number
  locationName: string
  chartData: unknown | null
}

export type ChartContext =
  | ChartContextPerson
  | ChartContextNewChart
  | ChartContextCurrentTransits
