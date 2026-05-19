export type MapVariant = 'regional' | 'world'

export interface AcgLine {
  planet: string
  lineType: string          // 'AC' | 'DC' | 'MC' | 'IC'
  coordinates: [number, number][]
  color: string
  weight: number
  dashed: boolean
  visible: boolean
}

export interface MapViewport {
  center: [number, number]  // [lng, lat]
  zoom: number
  bearing: number
  pitch: number
}

export interface MapStyle {
  baseStyle: string         // MapTiler style ID, e.g. 'dataviz-dark'
  lineOpacity: number       // 0–1
}

export interface StaticImage {
  url: string
  width: number
  height: number
}

export interface PinnedLabel {
  planet: string
  lineType: string
  lngLat: [number, number]       // geo position where the user clicked
  label: string                  // display text e.g. "☉ Sun AC"
  color: string                  // line color for the symbol
}

export interface ParanLine {
  planet: string        // first planet e.g. 'Uranus'
  planet2: string       // second planet e.g. 'Venus'
  paranType1: string    // first planet's angle: 'Rise' | 'Culminate' | 'Set' | 'AntiCulm'
  paranType2: string    // second planet's angle: 'Rise' | 'Culminate' | 'Set' | 'AntiCulm'
  latitude: number      // exact latitude of paran
  orb: number           // orb in degrees
  color: string         // from PLANET_COLORS for planet
  dashed: boolean       // RS/RS = false (solid), RS/MC = true (dashed)
}

export interface MapState {
  variant: MapVariant
  viewport: MapViewport
  lines: AcgLine[]
  style: MapStyle
  staticImage: StaticImage | null
  pinnedLabels?: PinnedLabel[]
  paranLines?: ParanLine[]    // populated from /api/parans/[personId]
  showParans?: boolean        // master visibility toggle, default false
}
