export type MacroCategory = 'planet_line' | 'angle' | 'planet_angle' | 'paran' | 'houses' | 'planet' | 'sign' | 'foundations' | 'lunation'

export interface MacroTags {
  // Category-specific scope fields
  planet?: string
  angle?: string       // AC, DC, MC, IC
  planet_1?: string    // for paran
  planet_2?: string    // for paran
  phase?: string       // for lunation: new, waxing_crescent, first_quarter, waxing_gibbous, full, waning_gibbous, last_quarter, waning_crescent

  // Optional modifiers
  sign?: string
  house?: string
  variant?: string
  tone?: string

  // Legacy tag arrays (preserved for backward compat)
  planets?: string[]
  signs?: string[]
  houses?: string[]
  lineTypes?: string[]
}

export interface Macro {
  id: string
  category: MacroCategory
  triggerKey: string   // acts as "key" in import/export
  title: string
  contentJson: unknown // TipTap doc = interpretation body
  layout: string | null
  images: unknown[]
  tags: MacroTags | null
  createdAt: string
  updatedAt: string
}

// Legacy type preserved for old imports
export interface MacroImage {
  url: string
  key: string
  alt: string
  caption: string
}
