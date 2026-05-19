/**
 * SFcht Binary Format Parser
 *
 * Discovered by empirical analysis of real .SFcht files (Zen.SFcht, 2026-03-17).
 * The SFcht format is a proprietary binary format used by Solar Fire astrology software
 * to store person/chart records. It is NOT SQLite.
 *
 * ============================================================
 * FILE STRUCTURE
 * ============================================================
 *
 * HEADER (86 bytes, offsets 0x00–0x55):
 *   0x00       uint8     Format version/type marker (observed: 0x03)
 *   0x01       uint8     Padding (0x00)
 *   0x02–0x51  bytes[80] Space-padded reserved region (0x20 fill)
 *   0x52–0x55  uint32LE  Record count
 *   0x56–0x57  bytes[2]  First record prefix (part of record[0])
 *
 * RECORDS (300-byte stride each):
 *   Records begin at file offset 0x56. Each record is exactly 0x12C (300) bytes.
 *   Record N starts at: 0x56 + N * 0x12C
 *
 * RECORD LAYOUT (offsets relative to record base):
 *   +0x00  uint8       lng_west_flag    1 = West hemisphere (lng is negative), 0 = East
 *   +0x01  uint8       flags2           Purpose unknown (observed: always 0x01)
 *   +0x02  char[50]    name             Space-padded ASCII (trimEnd to recover)
 *   +0x34  char[20]    city             Space-padded ASCII
 *   +0x48  char[20]    state_country    Space-padded ASCII (state or country name)
 *   +0x5C  float32LE   lng_magnitude    Absolute value of longitude (always positive)
 *   +0x60  float32LE   lat              Signed latitude (negative = South hemisphere)
 *   +0x64  uint16LE    year             Birth year (e.g. 1990)
 *   +0x66  uint8       month            Birth month, 1–12
 *   +0x67  uint8       day              Birth day, 1–31
 *   +0x68  uint8       hour             Birth hour, 0–23 (local time)
 *   +0x69  uint8       minute           Birth minute, 0–59
 *   +0x6A  uint8       utc_sign_flag    Observed: 0x00 for negative (West) UTC offsets.
 *                                       East hemisphere sign encoding unknown (no samples).
 *   +0x6B  float32LE   utc_offset_mag   Absolute value of UTC offset in hours (e.g. 5.0 for UTC-5)
 *   +0x6F  char[6]     tz_abbrev        Space/null-padded ASCII TZ abbreviation (e.g. "EST   ")
 *   +0x75  bytes[...]  extended_data    Chart data, notes, secondary persons, etc. (not parsed)
 *
 * KNOWN LIMITATIONS / CAVEATS:
 *   - Only two records from one file were analyzed (both West hemisphere).
 *   - East hemisphere UTC offset sign encoding is inferred (utc_sign_flag assumed 0x01).
 *   - The lat field carries its own sign (negative for South); lng uses the separate flag.
 *   - Strings are ASCII space-padded, not null-terminated (though null may trail spaces).
 *   - Record count is a uint32LE at file offset 0x52. Malformed files may have count > actual data.
 *   - The file does NOT start with "SQLite format 3\0" — it is raw binary, not SQLite.
 */

export interface SFchtRecord {
  name: string;
  birthDate: string;       // "YYYY-MM-DD"
  birthTime: string;       // "HH:MM"
  utcOffsetHours: number;  // numeric UTC offset (e.g., -5, 5.5)
  birthPlace: string;      // "City, State/Country"
  birthLat: number;        // decimal degrees (negative = South)
  birthLng: number;        // decimal degrees (negative = West)
}

// ----------------------------------------------------------------
// Format constants (all offsets relative to record base)
// ----------------------------------------------------------------
const FILE_HEADER_OFFSET = 0x56;      // first record starts here
const RECORD_STRIDE      = 0x12C;     // 300 bytes per record
const RECORD_COUNT_OFFSET = 0x52;     // uint32LE in file header

const OFF_LNG_WEST_FLAG  = 0x00;
const OFF_NAME           = 0x02;
const OFF_CITY           = 0x34;
const OFF_STATE_COUNTRY  = 0x48;
const OFF_LNG_MAG        = 0x5C;
const OFF_LAT            = 0x60;
const OFF_YEAR           = 0x64;
const OFF_MONTH          = 0x66;
const OFF_DAY            = 0x67;
const OFF_HOUR           = 0x68;
const OFF_MINUTE         = 0x69;
const OFF_UTC_SIGN_FLAG  = 0x6A;
const OFF_UTC_OFFSET_MAG = 0x6B;

const NAME_LEN           = 50;
const CITY_LEN           = 20;
const STATE_LEN          = 20;

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------

function readPaddedString(buf: Buffer, offset: number, length: number): string {
  return buf.slice(offset, offset + length).toString("ascii").replace(/\0/g, "").trimEnd();
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

// ----------------------------------------------------------------
// Parser
// ----------------------------------------------------------------

/**
 * Check if a position in the buffer looks like a valid record start.
 * Records start with two flag bytes (0x00 or 0x01) followed by an uppercase ASCII name,
 * and have valid date fields at the expected offsets.
 */
function isRecordStart(buffer: Buffer, pos: number): boolean {
  if (pos + 0x6C > buffer.length) return false;

  const b0 = buffer[pos];
  const b1 = buffer[pos + 1];
  if ((b0 !== 0 && b0 !== 1) || (b1 !== 0 && b1 !== 1)) return false;

  // Name should start with uppercase A-Z
  const nameStart = buffer[pos + 2];
  if (nameStart < 65 || nameStart > 90) return false;

  // Date fields should be plausible
  const year = buffer.readUInt16LE(pos + OFF_YEAR);
  const month = buffer[pos + OFF_MONTH];
  const day = buffer[pos + OFF_DAY];
  if (year < 1800 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;

  return true;
}

function parseRecordAt(buffer: Buffer, base: number): SFchtRecord {
  const lngWestFlag  = buffer[base + OFF_LNG_WEST_FLAG];
  const utcSignFlag  = buffer[base + OFF_UTC_SIGN_FLAG];

  const name        = readPaddedString(buffer, base + OFF_NAME, NAME_LEN);
  const city        = readPaddedString(buffer, base + OFF_CITY, CITY_LEN);
  const stateCountry = readPaddedString(buffer, base + OFF_STATE_COUNTRY, STATE_LEN);

  const lngMag  = buffer.readFloatLE(base + OFF_LNG_MAG);
  const lat     = buffer.readFloatLE(base + OFF_LAT);
  const lng     = lngWestFlag === 1 ? -lngMag : lngMag;

  const year   = buffer.readUInt16LE(base + OFF_YEAR);
  const month  = buffer[base + OFF_MONTH];
  const day    = buffer[base + OFF_DAY];
  const hour   = buffer[base + OFF_HOUR];
  const minute = buffer[base + OFF_MINUTE];

  const utcMag = buffer.readFloatLE(base + OFF_UTC_OFFSET_MAG);
  const utcOffsetHours = utcSignFlag === 0x01 ? utcMag : -utcMag;

  const birthPlace = stateCountry ? `${city}, ${stateCountry}` : city;
  const birthDate = `${year}-${pad2(month)}-${pad2(day)}`;
  const birthTime = `${pad2(hour)}:${pad2(minute)}`;

  return {
    name,
    birthDate,
    birthTime,
    utcOffsetHours,
    birthPlace,
    birthLat: lat,
    birthLng: lng,
  };
}

export function parseSFcht(buffer: Buffer): SFchtRecord[] {
  if (buffer.length < FILE_HEADER_OFFSET + 4) {
    return [];
  }

  // Strategy: scan for record boundaries instead of using a fixed stride.
  // SFcht records are variable-length (biography/notes data varies per record).
  // Each record starts with two flag bytes (0/1) followed by an uppercase name
  // and has valid date fields at fixed offsets within the record.

  // First, try the fast path: fixed stride from the first record.
  // If the second record validates at RECORD_STRIDE, use the fixed approach
  // (works for files without biography data).
  const recordCount = buffer.readUInt32LE(RECORD_COUNT_OFFSET);
  if (recordCount === 0) return [];

  const fixedSecond = FILE_HEADER_OFFSET + RECORD_STRIDE;
  const useFixedStride = fixedSecond < buffer.length && isRecordStart(buffer, fixedSecond);

  if (useFixedStride) {
    const requiredLength = FILE_HEADER_OFFSET + recordCount * RECORD_STRIDE;
    if (buffer.length < requiredLength) return [];

    const records: SFchtRecord[] = [];
    for (let i = 0; i < recordCount; i++) {
      records.push(parseRecordAt(buffer, FILE_HEADER_OFFSET + i * RECORD_STRIDE));
    }
    return records;
  }

  // Variable-length records: scan for record boundaries
  const records: SFchtRecord[] = [];
  // Always parse the first record at the known header offset
  if (isRecordStart(buffer, FILE_HEADER_OFFSET)) {
    records.push(parseRecordAt(buffer, FILE_HEADER_OFFSET));
  }

  // Scan for subsequent records (minimum record size ~120 bytes)
  const MIN_RECORD_SIZE = 120;
  let searchFrom = FILE_HEADER_OFFSET + MIN_RECORD_SIZE;

  while (searchFrom < buffer.length - 0x6C) {
    if (isRecordStart(buffer, searchFrom)) {
      records.push(parseRecordAt(buffer, searchFrom));
      searchFrom += MIN_RECORD_SIZE;
    } else {
      searchFrom++;
    }
  }

  return records;
}
