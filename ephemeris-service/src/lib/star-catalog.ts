import type { FixedStarEntry } from './paran-types.js';

/**
 * Default fixed star catalog for paran calculations.
 * Stars sourced from Brady's Book of Fixed Stars and the Ptolemaic tradition.
 * sweId values correspond to Swiss Ephemeris fixstar2_ut lookup names.
 * Stars are ordered roughly by right ascension.
 */
export const DEFAULT_STARS: FixedStarEntry[] = [
  // Andromeda / Pegasus region
  { name: 'Alpheratz', sweId: 'Alpheratz', designation: 'Alpha Andromedae', magnitude: 2.06, nature: 'Jupiter/Venus' },
  { name: 'Mirach', sweId: 'Mirach', designation: 'Beta Andromedae', magnitude: 2.05, nature: 'Venus/Jupiter' },
  { name: 'Almach', sweId: 'Almach', designation: 'Gamma Andromedae', magnitude: 2.10, nature: 'Venus' },
  { name: 'Scheat', sweId: 'Scheat', designation: 'Beta Pegasi', magnitude: 2.42, nature: 'Mars/Mercury' },
  { name: 'Markab', sweId: 'Markab', designation: 'Alpha Pegasi', magnitude: 2.49, nature: 'Mars/Mercury' },
  { name: 'Algenib', sweId: 'Algenib', designation: 'Gamma Pegasi', magnitude: 2.83, nature: 'Mars/Mercury' },

  // Perseus region
  { name: 'Algol', sweId: 'Algol', designation: 'Beta Persei', magnitude: 2.12, nature: 'Saturn/Jupiter' },
  { name: 'Mirfak', sweId: 'Mirfak', designation: 'Alpha Persei', magnitude: 1.79, nature: 'Jupiter/Saturn' },
  { name: 'Capulus', sweId: 'Capulus', designation: 'Eta Persei', magnitude: 3.77, nature: 'Mars/Mercury' },

  // Pleiades / Taurus region
  { name: 'Alcyone', sweId: 'Alcyone', designation: 'Eta Tauri', magnitude: 2.87, nature: 'Moon/Jupiter' },
  { name: 'Aldebaran', sweId: 'Aldebaran', designation: 'Alpha Tauri', magnitude: 0.85, nature: 'Mars' },
  { name: 'El Nath', sweId: 'El Nath', designation: 'Beta Tauri', magnitude: 1.65, nature: 'Mars/Jupiter' },

  // Auriga
  { name: 'Capella', sweId: 'Capella', designation: 'Alpha Aurigae', magnitude: 0.08, nature: 'Mars/Mercury' },

  // Gemini
  { name: 'Castor', sweId: 'Castor', designation: 'Alpha Geminorum', magnitude: 1.58, nature: 'Mars/Mercury' },
  { name: 'Pollux', sweId: 'Pollux', designation: 'Beta Geminorum', magnitude: 1.14, nature: 'Mars' },
  { name: 'Alhena', sweId: 'Alhena', designation: 'Gamma Geminorum', magnitude: 1.93, nature: 'Mercury/Venus' },
  { name: 'Mebsuda', sweId: 'Mebsuda', designation: 'Epsilon Geminorum', magnitude: 3.06, nature: 'Jupiter/Saturn' },

  // Orion region
  { name: 'Rigel', sweId: 'Rigel', designation: 'Beta Orionis', magnitude: 0.13, nature: 'Jupiter/Mars' },
  { name: 'Betelgeuse', sweId: 'Betelgeuse', designation: 'Alpha Orionis', magnitude: 0.50, nature: 'Mars/Mercury' },
  { name: 'Bellatrix', sweId: 'Bellatrix', designation: 'Gamma Orionis', magnitude: 1.64, nature: 'Mars/Mercury' },
  { name: 'Mintaka', sweId: 'Mintaka', designation: 'Delta Orionis', magnitude: 2.23, nature: 'Saturn/Mercury' },
  { name: 'Alnilam', sweId: 'Alnilam', designation: 'Epsilon Orionis', magnitude: 1.69, nature: 'Jupiter/Saturn' },
  { name: 'Alnitak', sweId: 'Alnitak', designation: 'Zeta Orionis', magnitude: 1.88, nature: 'Jupiter/Saturn' },
  { name: 'Saiph', sweId: 'Saiph', designation: 'Kappa Orionis', magnitude: 2.07, nature: 'Saturn/Jupiter' },

  // Canis Major / Minor
  { name: 'Sirius', sweId: 'Sirius', designation: 'Alpha Canis Majoris', magnitude: -1.46, nature: 'Jupiter/Mars' },
  { name: 'Mirzam', sweId: 'Mirzam', designation: 'Beta Canis Majoris', magnitude: 1.98, nature: 'Mars/Mercury' },
  { name: 'Procyon', sweId: 'Procyon', designation: 'Alpha Canis Minoris', magnitude: 0.34, nature: 'Mercury/Mars' },

  // Argo Navis / Carina / Puppis
  { name: 'Canopus', sweId: 'Canopus', designation: 'Alpha Carinae', magnitude: -0.74, nature: 'Saturn/Jupiter' },
  { name: 'Naos', sweId: 'Naos', designation: 'Zeta Puppis', magnitude: 2.25, nature: 'Saturn/Jupiter' },
  { name: 'Avior', sweId: 'Avior', designation: 'Epsilon Carinae', magnitude: 1.86, nature: 'Saturn/Jupiter' },

  // Hydra / Leo Minor
  { name: 'Alphard', sweId: 'Alphard', designation: 'Alpha Hydrae', magnitude: 1.98, nature: 'Saturn/Venus' },

  // Leo
  { name: 'Regulus', sweId: 'Regulus', designation: 'Alpha Leonis', magnitude: 1.35, nature: 'Mars/Jupiter' },
  { name: 'Algieba', sweId: 'Algieba', designation: 'Gamma Leonis', magnitude: 1.98, nature: 'Saturn/Mars' },
  { name: 'Zosma', sweId: 'Zosma', designation: 'Delta Leonis', magnitude: 2.56, nature: 'Saturn/Venus' },
  { name: 'Denebola', sweId: 'Denebola', designation: 'Beta Leonis', magnitude: 2.14, nature: 'Saturn/Venus' },

  // Ursa Major
  { name: 'Dubhe', sweId: 'Dubhe', designation: 'Alpha Ursae Majoris', magnitude: 1.79, nature: 'Mars/Saturn' },
  { name: 'Merak', sweId: 'Merak', designation: 'Beta Ursae Majoris', magnitude: 2.37, nature: 'Mars' },
  { name: 'Phecda', sweId: 'Phecda', designation: 'Gamma Ursae Majoris', magnitude: 2.44, nature: 'Mars' },
  { name: 'Megrez', sweId: 'Megrez', designation: 'Delta Ursae Majoris', magnitude: 3.31, nature: 'Mars/Saturn' },
  { name: 'Alioth', sweId: 'Alioth', designation: 'Epsilon Ursae Majoris', magnitude: 1.77, nature: 'Mars' },
  { name: 'Mizar', sweId: 'Mizar', designation: 'Zeta Ursae Majoris', magnitude: 2.27, nature: 'Mars' },
  { name: 'Alkaid', sweId: 'Alkaid', designation: 'Eta Ursae Majoris', magnitude: 1.86, nature: 'Mars/Mercury' },

  // Virgo
  { name: 'Vindemiatrix', sweId: 'Vindemiatrix', designation: 'Epsilon Virginis', magnitude: 2.83, nature: 'Saturn/Mercury' },
  { name: 'Spica', sweId: 'Spica', designation: 'Alpha Virginis', magnitude: 0.97, nature: 'Venus/Mars' },

  // Bootes
  { name: 'Arcturus', sweId: 'Arcturus', designation: 'Alpha Bootis', magnitude: -0.04, nature: 'Mars/Jupiter' },
  { name: 'Seginus', sweId: 'Seginus', designation: 'Gamma Bootis', magnitude: 3.03, nature: 'Saturn/Mercury' },

  // Southern Cross / Centaurus
  { name: 'Acrux', sweId: 'Acrux', designation: 'Alpha Crucis', magnitude: 0.77, nature: 'Jupiter/Mars' },
  { name: 'Mimosa', sweId: 'Mimosa', designation: 'Beta Crucis', magnitude: 1.25, nature: 'Mars/Jupiter' },
  { name: 'Gacrux', sweId: 'Gacrux', designation: 'Gamma Crucis', magnitude: 1.63, nature: 'Mars/Jupiter' },
  { name: 'Hadar', sweId: 'Hadar', designation: 'Beta Centauri', magnitude: 0.61, nature: 'Venus/Jupiter' },
  { name: 'Toliman', sweId: 'Toliman', designation: 'Alpha Centauri', magnitude: -0.27, nature: 'Venus/Jupiter' },

  // Libra
  { name: 'Zubenelgenubi', sweId: 'Zubenelgenubi', designation: 'Alpha Librae', magnitude: 2.75, nature: 'Saturn/Mars' },
  { name: 'Zubeneschamali', sweId: 'Zubeneschamali', designation: 'Beta Librae', magnitude: 2.61, nature: 'Jupiter/Mars' },

  // Scorpius
  { name: 'Graffias', sweId: 'Graffias', designation: 'Beta Scorpii', magnitude: 2.62, nature: 'Mars/Saturn' },
  { name: 'Antares', sweId: 'Antares', designation: 'Alpha Scorpii', magnitude: 0.96, nature: 'Mars/Jupiter' },
  { name: 'Lesath', sweId: 'Lesath', designation: 'Upsilon Scorpii', magnitude: 2.69, nature: 'Mars/Mercury' },
  { name: 'Shaula', sweId: 'Shaula', designation: 'Lambda Scorpii', magnitude: 1.63, nature: 'Mars/Mercury' },
  { name: 'Sargas', sweId: 'Sargas', designation: 'Theta Scorpii', magnitude: 1.87, nature: 'Jupiter/Mars' },

  // Ophiuchus
  { name: 'Rasalhague', sweId: 'Rasalhague', designation: 'Alpha Ophiuchi', magnitude: 2.08, nature: 'Saturn/Venus' },
  { name: 'Ras Algethi', sweId: 'Ras Algethi', designation: 'Alpha Herculis', magnitude: 3.48, nature: 'Mars/Venus' },

  // Sagittarius
  { name: 'Rukbat', sweId: 'Rukbat', designation: 'Alpha Sagittarii', magnitude: 3.96, nature: 'Saturn/Jupiter' },

  // Lyra
  { name: 'Vega', sweId: 'Vega', designation: 'Alpha Lyrae', magnitude: 0.03, nature: 'Venus/Mercury' },

  // Aquila
  { name: 'Altair', sweId: 'Altair', designation: 'Alpha Aquilae', magnitude: 0.77, nature: 'Mars/Jupiter' },

  // Cygnus
  { name: 'Deneb Adige', sweId: 'Deneb Adige', designation: 'Alpha Cygni', magnitude: 1.25, nature: 'Venus/Mercury' },
  { name: 'Albireo', sweId: 'Albireo', designation: 'Beta Cygni', magnitude: 2.90, nature: 'Venus/Mercury' },

  // Capricornus / Aquarius
  { name: 'Dabih', sweId: 'Dabih', designation: 'Beta Capricorni', magnitude: 3.05, nature: 'Saturn/Venus' },
  { name: 'Sadalsuud', sweId: 'Sadalsuud', designation: 'Beta Aquarii', magnitude: 2.91, nature: 'Saturn/Mercury' },
  { name: 'Sadalmelik', sweId: 'Sadalmelik', designation: 'Alpha Aquarii', magnitude: 2.96, nature: 'Saturn/Mercury' },

  // Piscis Austrinus / Southern Fish
  { name: 'Fomalhaut', sweId: 'Fomalhaut', designation: 'Alpha Piscis Austrini', magnitude: 1.16, nature: 'Venus/Mercury' },

  // Eridanus
  { name: 'Achernar', sweId: 'Achernar', designation: 'Alpha Eridani', magnitude: 0.46, nature: 'Jupiter' },
  { name: 'Cursa', sweId: 'Cursa', designation: 'Beta Eridani', magnitude: 2.79, nature: 'Jupiter/Uranus' },

  // Cetus
  { name: 'Menkar', sweId: 'Menkar', designation: 'Alpha Ceti', magnitude: 2.54, nature: 'Saturn' },
  { name: 'Diphda', sweId: 'Diphda', designation: 'Beta Ceti', magnitude: 2.04, nature: 'Saturn/Mars' },
];
