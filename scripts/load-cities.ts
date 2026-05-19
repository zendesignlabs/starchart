/**
 * scripts/load-cities.ts
 *
 * One-time script to populate the City table from GeoNames data + spiritual sites.
 *
 * Usage:
 *   npx tsx --tsconfig tsconfig.json scripts/load-cities.ts
 *   or via: npm run load-cities
 *
 * Requires DATABASE_URL env var (Neon Postgres with PostGIS enabled).
 */

import * as https from "https";
import * as http from "http";
import * as fs from "fs";
import * as path from "path";
import * as readline from "readline";
import { execSync } from "child_process";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// ─── Prisma setup ─────────────────────────────────────────────────────────────

const connectionString = process.env.DATABASE_URL ?? "";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// ─── Types ────────────────────────────────────────────────────────────────────

interface CityRow {
  name: string;
  country: string;
  countryCode: string;
  adminRegion: string | null;
  lat: number;
  lng: number;
  population: number;
  scaleRank: number;
  isCapital: boolean;
  isSpiritualSite: boolean;
  spiritualTier: number | null;
  spiritualNotes: string | null;
}

interface SpiritualSite {
  name: string;
  countryCode: string;
  spiritualTier: number;
  spiritualNotes: string;
}

interface SpiritualSiteDirect extends SpiritualSite {
  lat: number;
  lng: number;
  country: string;
  adminRegion: string | null;
}

// ─── Spiritual sites list (name+countryCode lookup — flagged on GeoNames rows) ─

const SPIRITUAL_SITES: SpiritualSite[] = [
  // ── Hindu sacred cities ───────────────────────────────────────────────────
  {
    name: "Varanasi",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Hindu holy city on the Ganges; one of the world's oldest continuously inhabited cities and major pilgrimage site.",
  },
  {
    name: "Rishikesh",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Yoga capital of the world; sacred site at the foothills of the Himalayas where the Ganges enters the plains.",
  },
  {
    name: "Tiruvannamalai",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Home to the sacred Arunachaleswarar Temple and the holy Arunachala mountain; center of Shaiva devotion.",
  },
  {
    name: "Amritsar",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Home of the Golden Temple (Harmandir Sahib); holiest site in Sikhism and major pilgrimage center.",
  },
  {
    name: "Tirupati",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Home to Sri Venkateswara Temple on Tirumala hills; one of the most visited pilgrimage sites in the world.",
  },
  {
    name: "Haridwar",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Sacred gateway to the Himalayas where the Ganges descends to the plains; one of seven sacred cities in Hinduism.",
  },
  {
    name: "Mathura",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Birthplace of Lord Krishna; one of the seven sacred cities in Hinduism and major pilgrimage destination.",
  },
  {
    name: "Puri",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Home of the Jagannath Temple; one of the four dhamas (sacred abodes) and site of the famous Rath Yatra festival.",
  },
  {
    name: "Ajmer",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Home of the Dargah Sharif shrine of Sufi saint Moinuddin Chishti; major pilgrimage site for Muslims across South Asia.",
  },
  {
    name: "Vrindavan",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Sacred city of Krishna; believed to be the site where Krishna spent his childhood; filled with temples and ashrams.",
  },
  {
    name: "Pushkar",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "One of the five sacred dhamas in Hinduism; home to one of few Brahma temples in the world and sacred Pushkar Lake.",
  },
  {
    name: "Dwarka",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "One of the seven sacred cities (Sapta Puri); believed to be the ancient kingdom of Lord Krishna.",
  },
  {
    name: "Kedarnath",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "High Himalayan temple town; one of the 12 Jyotirlingas of Shiva and part of the Char Dham pilgrimage circuit.",
  },
  {
    name: "Badrinath",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "One of the Char Dham pilgrimage sites; temple town on the banks of the Alaknanda River in the Himalayas.",
  },
  {
    name: "Shirdi",
    countryCode: "IN",
    spiritualTier: 2,
    spiritualNotes:
      "Home of Sai Baba of Shirdi; major pilgrimage site for devotees across religions in Maharashtra.",
  },
  {
    name: "Bodh Gaya",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Buddhist pilgrimage site where Siddhartha Gautama attained enlightenment under the Bodhi tree.",
  },
  {
    name: "Ayodhya",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "Birthplace of Lord Rama; one of the seven sacred cities in Hinduism and site of the Ram Janmabhoomi temple.",
  },
  {
    name: "Kanchipuram",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "City of a thousand temples; one of the seven sacred cities in Hinduism and major center of Tamil culture.",
  },
  {
    name: "Hampi",
    countryCode: "IN",
    spiritualTier: 1,
    spiritualNotes:
      "UNESCO World Heritage Site; ruins of the Vijayanagara Empire with the sacred Virupaksha Temple complex.",
  },
  {
    name: "Somnath",
    countryCode: "IN",
    spiritualTier: 2,
    spiritualNotes:
      "Site of the first of the twelve Jyotirlingas; ancient temple town on the Gujarat coast.",
  },

  // ── Abrahamic sacred cities ───────────────────────────────────────────────
  {
    name: "Jerusalem",
    countryCode: "IL",
    spiritualTier: 1,
    spiritualNotes:
      "Sacred to Judaism, Christianity, and Islam; home to the Western Wall, Church of the Holy Sepulchre, and Al-Aqsa Mosque.",
  },
  {
    name: "Mecca",
    countryCode: "SA",
    spiritualTier: 1,
    spiritualNotes:
      "Holiest city in Islam; birthplace of the Prophet Muhammad and site of the annual Hajj pilgrimage.",
  },
  {
    name: "Medina",
    countryCode: "SA",
    spiritualTier: 1,
    spiritualNotes:
      "Second holiest city in Islam; site of the Prophet's Mosque and resting place of Muhammad.",
  },
  {
    name: "Nazareth",
    countryCode: "IL",
    spiritualTier: 1,
    spiritualNotes:
      "Hometown of Jesus of Nazareth; major Christian pilgrimage site with the Basilica of the Annunciation.",
  },
  {
    name: "Bethlehem",
    countryCode: "PS",
    spiritualTier: 1,
    spiritualNotes:
      "Birthplace of Jesus; major Christian pilgrimage site with the Church of the Nativity, one of the oldest churches in the world.",
  },
  {
    name: "Lalibela",
    countryCode: "ET",
    spiritualTier: 1,
    spiritualNotes:
      "Rock-hewn churches of Lalibela; major Ethiopian Orthodox Christian pilgrimage site and UNESCO World Heritage Site.",
  },
  {
    name: "Axum",
    countryCode: "ET",
    spiritualTier: 1,
    spiritualNotes:
      "Ancient city of the Aksumite Empire; believed by Ethiopian Orthodox Christians to be the home of the Ark of the Covenant.",
  },
  {
    name: "Lourdes",
    countryCode: "FR",
    spiritualTier: 1,
    spiritualNotes:
      "Catholic pilgrimage site in the French Pyrenees; famous for Marian apparitions and miraculous healings.",
  },
  {
    name: "Fátima",
    countryCode: "PT",
    spiritualTier: 1,
    spiritualNotes:
      "Major Catholic shrine in Portugal; site of the 1917 Marian apparitions witnessed by three shepherd children.",
  },
  {
    name: "Santiago de Compostela",
    countryCode: "ES",
    spiritualTier: 1,
    spiritualNotes:
      "Medieval pilgrimage destination; believed to be the burial site of Saint James the Apostle.",
  },
  {
    name: "Canterbury",
    countryCode: "GB",
    spiritualTier: 1,
    spiritualNotes:
      "Home of Canterbury Cathedral; seat of the Archbishop of Canterbury and historic pilgrimage destination.",
  },
  {
    name: "Assisi",
    countryCode: "IT",
    spiritualTier: 1,
    spiritualNotes:
      "Birthplace of Saint Francis of Assisi; major Catholic pilgrimage site in Umbria, Italy.",
  },
  {
    name: "Częstochowa",
    countryCode: "PL",
    spiritualTier: 1,
    spiritualNotes:
      "Home of the Jasna Góra Monastery and the Black Madonna icon; Poland's most important Catholic pilgrimage site.",
  },
  {
    name: "Wittenberg",
    countryCode: "DE",
    spiritualTier: 2,
    spiritualNotes:
      "Where Martin Luther nailed his 95 Theses; birthplace of the Protestant Reformation.",
  },

  // ── Buddhist sacred cities ────────────────────────────────────────────────
  {
    name: "Kyoto",
    countryCode: "JP",
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Japanese imperial capital with over 1,600 Buddhist temples and 400 Shinto shrines.",
  },
  {
    name: "Nara",
    countryCode: "JP",
    spiritualTier: 1,
    spiritualNotes:
      "Japan's first permanent capital; home to Tōdai-ji temple with its giant Buddha and sacred Kasuga Grand Shrine.",
  },

  // ── Islamic sacred cities ─────────────────────────────────────────────────
  {
    name: "Konya",
    countryCode: "TR",
    spiritualTier: 2,
    spiritualNotes:
      "Home of the Mevlana Mausoleum, tomb of Sufi poet Rumi; major pilgrimage site for Sufi devotees worldwide.",
  },

  // ── Pagan/Ancient sacred sites (with larger urban areas) ──────────────────
  {
    name: "Selçuk",
    countryCode: "TR",
    spiritualTier: 2,
    spiritualNotes:
      "Site of ancient Ephesus, including the Temple of Artemis and the House of the Virgin Mary.",
  },
];

// ─── Direct-insert spiritual sites (small population or alternate GeoNames name) ─

const SPIRITUAL_SITES_DIRECT: SpiritualSiteDirect[] = [
  // ── British Isles ──────────────────────────────────────────────────────────
  {
    name: "Glastonbury",
    countryCode: "GB",
    country: "United Kingdom",
    adminRegion: "Somerset",
    lat: 51.1450,
    lng: -2.7184,
    spiritualTier: 2,
    spiritualNotes:
      "Legendary site associated with King Arthur and the Holy Grail; major center for alternative spirituality in England.",
  },
  {
    name: "Stonehenge",
    countryCode: "GB",
    country: "United Kingdom",
    adminRegion: "Wiltshire",
    lat: 51.1789,
    lng: -1.8262,
    spiritualTier: 1,
    spiritualNotes:
      "Prehistoric monument on Salisbury Plain; aligned with solar solstices and equinoxes; UNESCO World Heritage Site.",
  },
  {
    name: "Avebury",
    countryCode: "GB",
    country: "United Kingdom",
    adminRegion: "Wiltshire",
    lat: 51.4259,
    lng: -1.8542,
    spiritualTier: 2,
    spiritualNotes:
      "Neolithic stone circle complex; larger than Stonehenge and surrounding a modern village; UNESCO World Heritage Site.",
  },
  {
    name: "Iona",
    countryCode: "GB",
    country: "United Kingdom",
    adminRegion: "Scotland",
    lat: 56.3320,
    lng: -6.3930,
    spiritualTier: 2,
    spiritualNotes:
      "Scottish island and center of Celtic Christianity; site of the 6th-century Iona Abbey founded by Saint Columba.",
  },
  {
    name: "Walsingham",
    countryCode: "GB",
    country: "United Kingdom",
    adminRegion: "Norfolk",
    lat: 52.8977,
    lng: 0.8753,
    spiritualTier: 2,
    spiritualNotes:
      "England's Nazareth; pilgrimage village with the Shrine of Our Lady of Walsingham, a major Catholic and Anglican holy site.",
  },

  // ── Ireland ────────────────────────────────────────────────────────────────
  {
    name: "Croagh Patrick",
    countryCode: "IE",
    country: "Ireland",
    adminRegion: "County Mayo",
    lat: 53.7618,
    lng: -9.6614,
    spiritualTier: 2,
    spiritualNotes:
      "Sacred mountain in Mayo where Saint Patrick fasted for 40 days; annual pilgrimage site on Reek Sunday.",
  },
  {
    name: "Knock",
    countryCode: "IE",
    country: "Ireland",
    adminRegion: "County Mayo",
    lat: 53.7930,
    lng: -8.9160,
    spiritualTier: 2,
    spiritualNotes:
      "Site of an 1879 Marian apparition; Ireland's national Marian shrine and major Catholic pilgrimage destination.",
  },

  // ── France ─────────────────────────────────────────────────────────────────
  {
    name: "Chartres",
    countryCode: "FR",
    country: "France",
    adminRegion: "Eure-et-Loir",
    lat: 48.4469,
    lng: 1.4893,
    spiritualTier: 1,
    spiritualNotes:
      "Home of Chartres Cathedral; masterpiece of French Gothic architecture and medieval pilgrimage destination.",
  },

  // ── Italy ──────────────────────────────────────────────────────────────────
  {
    name: "Loreto",
    countryCode: "IT",
    country: "Italy",
    adminRegion: "Marche",
    lat: 43.4398,
    lng: 13.6082,
    spiritualTier: 2,
    spiritualNotes:
      "Home of the Holy House of Loreto (Santa Casa); major Catholic pilgrimage site believed to be Mary's childhood home.",
  },

  // ── Germany ────────────────────────────────────────────────────────────────
  {
    name: "Externsteine",
    countryCode: "DE",
    country: "Germany",
    adminRegion: "North Rhine-Westphalia",
    lat: 51.8682,
    lng: 8.9176,
    spiritualTier: 2,
    spiritualNotes:
      "Sandstone rock formation in the Teutoburg Forest; sacred to Germanic pagans and later Christianized; major New Age pilgrimage site.",
  },

  // ── Poland ─────────────────────────────────────────────────────────────────
  {
    name: "Medjugorje",
    countryCode: "BA",
    country: "Bosnia and Herzegovina",
    adminRegion: "Herzegovina-Neretva",
    lat: 43.1927,
    lng: 17.6798,
    spiritualTier: 1,
    spiritualNotes:
      "Site of ongoing reported Marian apparitions since 1981; one of the most visited Catholic pilgrimage sites in the world.",
  },

  // ── Greece ─────────────────────────────────────────────────────────────────
  {
    name: "Delphi",
    countryCode: "GR",
    country: "Greece",
    adminRegion: "Central Greece",
    lat: 38.4824,
    lng: 22.5010,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Greek sanctuary of Apollo; home of the Oracle of Delphi, considered the center (omphalos) of the world.",
  },
  {
    name: "Mount Athos",
    countryCode: "GR",
    country: "Greece",
    adminRegion: "Central Macedonia",
    lat: 40.2013,
    lng: 24.2340,
    spiritualTier: 1,
    spiritualNotes:
      "Holy Mountain with 20 Eastern Orthodox monasteries; autonomous monastic community and UNESCO World Heritage Site.",
  },
  {
    name: "Meteora",
    countryCode: "GR",
    country: "Greece",
    adminRegion: "Thessaly",
    lat: 39.7217,
    lng: 21.6306,
    spiritualTier: 2,
    spiritualNotes:
      "Monasteries built atop towering rock formations in central Greece; UNESCO World Heritage Site and major pilgrimage destination.",
  },

  // ── Turkey ─────────────────────────────────────────────────────────────────
  {
    name: "Ephesus",
    countryCode: "TR",
    country: "Turkey",
    adminRegion: "Izmir",
    lat: 37.9395,
    lng: 27.3417,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Greek and Roman city; site of the Temple of Artemis (Seven Wonders), early Christian churches, and the House of the Virgin Mary.",
  },

  // ── India ──────────────────────────────────────────────────────────────────
  {
    name: "Sedona",
    countryCode: "US",
    country: "United States",
    adminRegion: "Arizona",
    lat: 34.8697,
    lng: -111.7610,
    spiritualTier: 2,
    spiritualNotes:
      "New Age spiritual center in Arizona known for energy vortexes and red rock formations.",
  },
  {
    name: "Mount Shasta",
    countryCode: "US",
    country: "United States",
    adminRegion: "California",
    lat: 41.4099,
    lng: -122.1949,
    spiritualTier: 2,
    spiritualNotes:
      "Volcanic peak in Northern California revered by indigenous peoples and New Age practitioners as a power center.",
  },

  // ── South Asia ─────────────────────────────────────────────────────────────
  {
    name: "Bodh Gaya",
    countryCode: "IN",
    country: "India",
    adminRegion: "Bihar",
    lat: 24.6961,
    lng: 84.9916,
    spiritualTier: 1,
    spiritualNotes:
      "Buddhist pilgrimage site where Siddhartha Gautama attained enlightenment under the Bodhi tree; UNESCO World Heritage Site.",
  },
  {
    name: "Rishikesh",
    countryCode: "IN",
    country: "India",
    adminRegion: "Uttarakhand",
    lat: 30.0869,
    lng: 78.2676,
    spiritualTier: 1,
    spiritualNotes:
      "Yoga capital of the world; sacred site at the foothills of the Himalayas where the Ganges enters the plains.",
  },
  {
    name: "Vrindavan",
    countryCode: "IN",
    country: "India",
    adminRegion: "Uttar Pradesh",
    lat: 27.5794,
    lng: 77.6931,
    spiritualTier: 1,
    spiritualNotes:
      "Sacred city of Krishna; believed to be the site where Krishna spent his childhood; filled with temples and ashrams.",
  },
  {
    name: "Pushkar",
    countryCode: "IN",
    country: "India",
    adminRegion: "Rajasthan",
    lat: 26.4897,
    lng: 74.5511,
    spiritualTier: 1,
    spiritualNotes:
      "One of the five sacred dhamas; home to one of few Brahma temples in the world and sacred Pushkar Lake.",
  },
  {
    name: "Kedarnath",
    countryCode: "IN",
    country: "India",
    adminRegion: "Uttarakhand",
    lat: 30.7346,
    lng: 79.0669,
    spiritualTier: 1,
    spiritualNotes:
      "High Himalayan temple town; one of the 12 Jyotirlingas of Shiva and part of the Char Dham pilgrimage circuit.",
  },
  {
    name: "Badrinath",
    countryCode: "IN",
    country: "India",
    adminRegion: "Uttarakhand",
    lat: 30.7433,
    lng: 79.4938,
    spiritualTier: 1,
    spiritualNotes:
      "One of the Char Dham pilgrimage sites; temple town on the banks of the Alaknanda River in the Himalayas.",
  },
  {
    name: "Dwarka",
    countryCode: "IN",
    country: "India",
    adminRegion: "Gujarat",
    lat: 22.2394,
    lng: 68.9673,
    spiritualTier: 1,
    spiritualNotes:
      "One of the seven sacred cities (Sapta Puri); believed to be the ancient kingdom of Lord Krishna.",
  },
  {
    name: "Somnath",
    countryCode: "IN",
    country: "India",
    adminRegion: "Gujarat",
    lat: 20.8880,
    lng: 70.4013,
    spiritualTier: 2,
    spiritualNotes:
      "Site of the first of the twelve Jyotirlingas; ancient temple town on the Gujarat coast.",
  },
  {
    name: "Shirdi",
    countryCode: "IN",
    country: "India",
    adminRegion: "Maharashtra",
    lat: 19.7648,
    lng: 74.4784,
    spiritualTier: 2,
    spiritualNotes:
      "Home of Sai Baba of Shirdi; major pilgrimage site for devotees across religions in Maharashtra.",
  },

  // ── Middle East ────────────────────────────────────────────────────────────
  {
    name: "Nazareth",
    countryCode: "IL",
    country: "Israel",
    adminRegion: "Northern District",
    lat: 32.6996,
    lng: 35.3035,
    spiritualTier: 1,
    spiritualNotes:
      "Hometown of Jesus of Nazareth; major Christian pilgrimage site with the Basilica of the Annunciation.",
  },
  {
    name: "Bethlehem",
    countryCode: "PS",
    country: "Palestine",
    adminRegion: "West Bank",
    lat: 31.7054,
    lng: 35.2024,
    spiritualTier: 1,
    spiritualNotes:
      "Birthplace of Jesus; major Christian pilgrimage site with the Church of the Nativity, one of the oldest churches in the world.",
  },
  {
    name: "Saint Catherine's Monastery",
    countryCode: "EG",
    country: "Egypt",
    adminRegion: "South Sinai",
    lat: 28.5566,
    lng: 33.9757,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Christian monastery at the foot of Mount Sinai; UNESCO World Heritage Site with one of the world's oldest libraries.",
  },

  // ── Africa ─────────────────────────────────────────────────────────────────
  {
    name: "Lalibela",
    countryCode: "ET",
    country: "Ethiopia",
    adminRegion: "Amhara",
    lat: 12.0320,
    lng: 39.0470,
    spiritualTier: 1,
    spiritualNotes:
      "Rock-hewn churches; major Ethiopian Orthodox Christian pilgrimage site and UNESCO World Heritage Site.",
  },
  {
    name: "Axum",
    countryCode: "ET",
    country: "Ethiopia",
    adminRegion: "Tigray",
    lat: 14.1287,
    lng: 38.7183,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient city of the Aksumite Empire; believed by Ethiopian Orthodox Christians to house the Ark of the Covenant.",
  },

  // ── Americas ───────────────────────────────────────────────────────────────
  {
    name: "Machu Picchu",
    countryCode: "PE",
    country: "Peru",
    adminRegion: "Cusco",
    lat: -13.1631,
    lng: -72.5450,
    spiritualTier: 1,
    spiritualNotes:
      "15th-century Inca citadel in the Andes; considered a sacred site aligned with astronomical events; UNESCO World Heritage Site.",
  },
  {
    name: "Chichen Itza",
    countryCode: "MX",
    country: "Mexico",
    adminRegion: "Yucatán",
    lat: 20.6843,
    lng: -88.5678,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Maya city; site of El Castillo pyramid aligned with equinox solar phenomenon; UNESCO World Heritage Site.",
  },
  {
    name: "Tikal",
    countryCode: "GT",
    country: "Guatemala",
    adminRegion: "Petén",
    lat: 17.2220,
    lng: -89.6237,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Maya city in the jungle; major ceremonial and political center with towering pyramids; UNESCO World Heritage Site.",
  },
  {
    name: "Palenque",
    countryCode: "MX",
    country: "Mexico",
    adminRegion: "Chiapas",
    lat: 17.5007,
    lng: -92.0421,
    spiritualTier: 1,
    spiritualNotes:
      "Ancient Maya city in Chiapas; renowned for its art, sculpture, and hieroglyphic inscriptions; UNESCO World Heritage Site.",
  },
  {
    name: "Tulum",
    countryCode: "MX",
    country: "Mexico",
    adminRegion: "Quintana Roo",
    lat: 20.2114,
    lng: -87.4654,
    spiritualTier: 2,
    spiritualNotes:
      "Coastal Maya ruins overlooking the Caribbean; once a major trading port and ceremonial site.",
  },
  {
    name: "Ollantaytambo",
    countryCode: "PE",
    country: "Peru",
    adminRegion: "Cusco",
    lat: -13.2577,
    lng: -72.2637,
    spiritualTier: 2,
    spiritualNotes:
      "Inca town and archaeological site in the Sacred Valley of the Incas; living Inca town with original layout intact.",
  },
  {
    name: "Sacred Valley Pisac",
    countryCode: "PE",
    country: "Peru",
    adminRegion: "Cusco",
    lat: -13.4182,
    lng: -71.8448,
    spiritualTier: 2,
    spiritualNotes:
      "Inca ruins of Pisac in the Sacred Valley of Peru; major ceremonial complex and agricultural terraces.",
  },
  {
    name: "Isla del Sol",
    countryCode: "BO",
    country: "Bolivia",
    adminRegion: "La Paz",
    lat: -16.0146,
    lng: -69.1673,
    spiritualTier: 2,
    spiritualNotes:
      "Sacred island in Lake Titicaca; birthplace of the Inca sun god; site of ancient temples and shrines.",
  },

  // ── Southeast Asia / Pacific ───────────────────────────────────────────────
  {
    name: "Angkor Wat",
    countryCode: "KH",
    country: "Cambodia",
    adminRegion: "Siem Reap",
    lat: 13.4125,
    lng: 103.8670,
    spiritualTier: 1,
    spiritualNotes:
      "Largest religious monument in the world; 12th-century Hindu-Buddhist temple complex; UNESCO World Heritage Site.",
  },
  {
    name: "Borobudur",
    countryCode: "ID",
    country: "Indonesia",
    adminRegion: "Central Java",
    lat: -7.6079,
    lng: 110.2038,
    spiritualTier: 1,
    spiritualNotes:
      "9th-century Mahayana Buddhist temple; largest Buddhist monument in the world; UNESCO World Heritage Site.",
  },
  {
    name: "Uluru",
    countryCode: "AU",
    country: "Australia",
    adminRegion: "Northern Territory",
    lat: -25.3444,
    lng: 131.0369,
    spiritualTier: 1,
    spiritualNotes:
      "Sacred sandstone monolith in the Australian outback; deeply sacred to the Anangu Aboriginal people.",
  },

  // ── Fátima (alternate accent spelling for direct insert) ───────────────────
  {
    name: "Fatima",
    countryCode: "PT",
    country: "Portugal",
    adminRegion: "Santarém",
    lat: 39.6191,
    lng: -8.6663,
    spiritualTier: 1,
    spiritualNotes:
      "Major Catholic shrine in Portugal; site of the 1917 Marian apparitions witnessed by three shepherd children.",
  },
];

// ─── GeoNames columns (0-indexed) ─────────────────────────────────────────────
// 0: geonameid, 1: name, 2: asciiname, 3: alternatenames, 4: latitude, 5: longitude,
// 6: featureClass, 7: featureCode, 8: countryCode, 9: cc2, 10: admin1Code,
// 11: admin2Code, 12: admin3Code, 13: admin4Code, 14: population, 15: elevation,
// 16: dem, 17: timezone, 18: modificationDate

const COL_NAME = 1;
const COL_LAT = 4;
const COL_LNG = 5;
const COL_FEATURE_CLASS = 6;
const COL_COUNTRY_CODE = 8;
const COL_ADMIN1 = 10;
const COL_POPULATION = 14;

const MIN_POPULATION = 100_000;
const BATCH_SIZE = 200;
const BATCH_DELAY_MS = 500;

// ─── Download helpers ─────────────────────────────────────────────────────────

function download(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const protocol = url.startsWith("https") ? https : http;

    protocol
      .get(url, (response) => {
        if (
          response.statusCode &&
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location
        ) {
          // Follow redirect
          file.close();
          fs.unlinkSync(dest);
          download(response.headers.location, dest).then(resolve).catch(reject);
          return;
        }

        if (response.statusCode !== 200) {
          reject(new Error(`HTTP ${response.statusCode} downloading ${url}`));
          return;
        }

        response.pipe(file);
        file.on("finish", () => {
          file.close();
          resolve();
        });
      })
      .on("error", (err) => {
        fs.unlinkSync(dest);
        reject(err);
      });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Parse GeoNames TSV ───────────────────────────────────────────────────────

async function parseCitiesTSV(tsvPath: string): Promise<CityRow[]> {
  const cities: CityRow[] = [];
  let linesRead = 0;

  const fileStream = fs.createReadStream(tsvPath, { encoding: "utf8" });
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  for await (const line of rl) {
    linesRead++;
    if (!line || line.startsWith("#")) continue;

    const cols = line.split("\t");
    if (cols.length < 15) continue;

    const featureClass = cols[COL_FEATURE_CLASS];
    if (featureClass !== "P") continue;

    const population = parseInt(cols[COL_POPULATION], 10);
    if (isNaN(population) || population < MIN_POPULATION) continue;

    const lat = parseFloat(cols[COL_LAT]);
    const lng = parseFloat(cols[COL_LNG]);
    if (isNaN(lat) || isNaN(lng)) continue;

    const countryCode = cols[COL_COUNTRY_CODE]?.trim() ?? "";
    const adminRegion = cols[COL_ADMIN1]?.trim() || null;

    cities.push({
      name: cols[COL_NAME]?.trim() ?? "",
      country: countryCode, // Use countryCode as country name fallback
      countryCode,
      adminRegion,
      lat,
      lng,
      population,
      scaleRank: 0,
      isCapital: false,
      isSpiritualSite: false,
      spiritualTier: null,
      spiritualNotes: null,
    });

    if (cities.length % 500 === 0) {
      console.log(`  Parsed ${cities.length} qualifying cities (${linesRead} lines read)...`);
    }
  }

  return cities;
}

// ─── Batch insert ─────────────────────────────────────────────────────────────

async function insertCitiesInBatches(cities: CityRow[]): Promise<number> {
  let totalInserted = 0;

  for (let i = 0; i < cities.length; i += BATCH_SIZE) {
    const batch = cities.slice(i, i + BATCH_SIZE);

    const result = await prisma.city.createMany({
      data: batch,
      skipDuplicates: true,
    });

    totalInserted += result.count;

    const progress = Math.min(i + BATCH_SIZE, cities.length);
    console.log(`  Inserted batch ${Math.ceil(progress / BATCH_SIZE)} — ${progress}/${cities.length} cities processed (${totalInserted} inserted)`);

    // Avoid overwhelming Neon free tier (Pitfall 7)
    if (i + BATCH_SIZE < cities.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  return totalInserted;
}

// ─── Upsert spiritual sites ───────────────────────────────────────────────────

async function upsertSpiritualSites(): Promise<void> {
  console.log(`\nUpserting ${SPIRITUAL_SITES.length} spiritual sites...`);

  for (const site of SPIRITUAL_SITES) {
    // Find existing city by name + countryCode, then mark it as a spiritual site
    const existing = await prisma.city.findFirst({
      where: { name: site.name, countryCode: site.countryCode },
    });

    if (existing) {
      await prisma.city.update({
        where: { id: existing.id },
        data: {
          isSpiritualSite: true,
          spiritualTier: site.spiritualTier,
          spiritualNotes: site.spiritualNotes,
        },
      });
      console.log(`  Updated spiritual site: ${site.name} (${site.countryCode})`);
    } else {
      // City not in GeoNames data (below 100k pop or alternate name) — will be caught by insertSpiritualSitesDirect
      console.log(`  Note: ${site.name} (${site.countryCode}) not found in loaded cities — will attempt direct insert.`);
    }
  }
}

// ─── Direct insert spiritual sites (sub-100k population or alternate names) ──

async function insertSpiritualSitesDirect(): Promise<void> {
  console.log(`\nInserting ${SPIRITUAL_SITES_DIRECT.length} spiritual sites with direct coordinates...`);
  let inserted = 0;
  let skipped = 0;
  for (const site of SPIRITUAL_SITES_DIRECT) {
    const existing = await prisma.city.findFirst({
      where: { name: site.name, countryCode: site.countryCode },
    });
    if (existing) { skipped++; continue; }
    await prisma.city.create({
      data: {
        name: site.name,
        country: site.country,
        countryCode: site.countryCode,
        adminRegion: site.adminRegion,
        lat: site.lat,
        lng: site.lng,
        population: 10000,
        scaleRank: 9,
        isCapital: false,
        isSpiritualSite: true,
        spiritualTier: site.spiritualTier,
        spiritualNotes: site.spiritualNotes,
      },
    });
    inserted++;
  }
  console.log(`Direct insert: ${inserted} inserted, ${skipped} already existed`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const tmpDir = path.join(process.cwd(), ".tmp-geonames");
  const tsvPath = path.join(tmpDir, "cities15000.txt");
  const zipPath = path.join(tmpDir, "cities15000.zip");

  console.log("=== Starchart City Data Loader ===\n");

  // Create temp dir
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }

  // Step 1: Download GeoNames data
  if (!fs.existsSync(tsvPath)) {
    console.log("Downloading GeoNames cities15000.zip (~35MB)...");
    const zipUrl = "https://download.geonames.org/export/dump/cities15000.zip";
    await download(zipUrl, zipPath);
    console.log("Download complete. Extracting...");

    // Extract zip using system unzip
    execSync(`unzip -o "${zipPath}" -d "${tmpDir}"`, { stdio: "inherit" });

    console.log("Extraction complete.");
  } else {
    console.log("GeoNames file already exists, skipping download.");
  }

  // Step 2: Parse TSV
  console.log("\nParsing GeoNames TSV (filtering pop >= 100,000)...");
  const cities = await parseCitiesTSV(tsvPath);
  console.log(`\nTotal qualifying cities: ${cities.length}`);

  // Step 3: Insert in batches
  console.log(`\nInserting ${cities.length} cities in batches of ${BATCH_SIZE}...`);
  const inserted = await insertCitiesInBatches(cities);
  console.log(`\nInserted ${inserted} new cities.`);

  // Step 4: Upsert spiritual sites (flag existing GeoNames rows)
  await upsertSpiritualSites();

  // Step 5: Direct-insert spiritual sites with known coordinates (sub-100k or alternate names)
  await insertSpiritualSitesDirect();

  // Step 6: Update geom column for all rows (including newly direct-inserted)
  console.log("\nUpdating PostGIS geom column...");
  await prisma.$queryRaw`UPDATE "City" SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326) WHERE geom IS NULL`;
  console.log("geom column updated.");

  // Step 7: Verify row count
  const countResult = await prisma.$queryRaw<[{ count: bigint }]>`SELECT COUNT(*) as count FROM "City"`;
  const cityCount = Number(countResult[0].count);

  const spiritualCountResult = await prisma.$queryRaw<[{ count: bigint }]>`SELECT COUNT(*) as count FROM "City" WHERE "isSpiritualSite" = true`;
  const spiritualCount = Number(spiritualCountResult[0].count);

  // Cleanup temp files (optional — comment out to preserve for re-runs)
  // fs.rmSync(tmpDir, { recursive: true })

  console.log("\n=== City load complete ===");
  console.log(`  Total cities: ${cityCount}`);
  console.log(`  Spiritual sites: ${spiritualCount}`);
}

main()
  .catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
