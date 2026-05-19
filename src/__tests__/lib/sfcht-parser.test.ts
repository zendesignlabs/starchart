import { describe, it, expect } from "vitest";
import { parseSFcht, SFchtRecord } from "@/lib/sfcht-parser";

// ---------------------------------------------------------------------------
// Fixtures derived from real Zen.SFcht file (Solar Fire format, 2 records).
// Both records were confirmed against known persons before use as test data.
//
// singleRecordFixture: header (record count patched to 1) + record[0] only
//   Record 0 — Zen, Atlanta Georgia, 1990-12-03 23:05, EST (UTC-5)
//
// multiRecordFixture: the full original file (2 records)
//   Record 1 — Roger, Campo Grande Brazil, 1981-01-13 08:45, AST (UTC-4)
// ---------------------------------------------------------------------------

const SINGLE_RECORD_B64 =
  "AwAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAEAAAABAVplbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgQXRsYW50YSAgICAgICAgICAgICBHZW9yZ2lhICAgICAgICAgICAgIK/GqELd/gZCxgcMAxcFAAAAoEBFU1QgIAACICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAAGgEAAAAAAQAAAAAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAAAAAAAAAAAOgHAxUOAAQAAAAAICAgICAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

const MULTI_RECORD_B64 =
  "AwAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAIAAAABAVplbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgQXRsYW50YSAgICAgICAgICAgICBHZW9yZ2lhICAgICAgICAgICAgIK/GqELd/gZCxgcMAxcFAAAAoEBFU1QgIAACICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAAGgEAAAAAAQAAAAAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAAAAAAAAAAAOgHAxUOAAQAAAAAICAgICAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAVJvZ2VyICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgQ2FtcG8gR3JhbmRlICAgICAgICBCcmF6aWwgICAgICAgICAgICAgIN98WkLAt6PBvQcBDQgtAAAAgEBBU1QgIAAAICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAAGgEAAAAAAQAAAAAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAAAAAAAAAAAOgHAxUOCQoAAAAAICAgICAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

function b64ToBuffer(b64: string): Buffer {
  return Buffer.from(b64, "base64");
}

describe("parseSFcht", () => {
  it("returns empty array for empty buffer", () => {
    expect(parseSFcht(Buffer.alloc(0))).toEqual([]);
  });

  it("returns empty array for non-SFcht buffer", () => {
    expect(parseSFcht(Buffer.from("not a sfcht file"))).toEqual([]);
  });

  it("returns empty array when declared record count is 0", () => {
    const buf = Buffer.alloc(90, 0x20);
    buf[0] = 0x03;
    buf[0x52] = 0x00; // record count = 0
    expect(parseSFcht(buf)).toEqual([]);
  });

  it("returns empty array when buffer too small for declared record count", () => {
    const buf = Buffer.alloc(90, 0x20);
    buf[0] = 0x03;
    buf.writeUInt32LE(5, 0x52); // claims 5 records but buffer is tiny
    expect(parseSFcht(buf)).toEqual([]);
  });

  describe("single-record fixture (Zen / Atlanta)", () => {
    let records: SFchtRecord[];

    beforeAll(() => {
      records = parseSFcht(b64ToBuffer(SINGLE_RECORD_B64));
    });

    it("returns exactly one record", () => {
      expect(records).toHaveLength(1);
    });

    it("extracts name", () => {
      expect(records[0].name).toBe("Zen");
    });

    it("extracts birthDate in YYYY-MM-DD format", () => {
      expect(records[0].birthDate).toBe("1990-12-03");
    });

    it("extracts birthTime in HH:MM format", () => {
      expect(records[0].birthTime).toBe("23:05");
    });

    it("extracts utcOffsetHours as negative number for EST", () => {
      expect(records[0].utcOffsetHours).toBeCloseTo(-5, 1);
    });

    it("extracts birthPlace combining city and state", () => {
      expect(records[0].birthPlace).toBe("Atlanta, Georgia");
    });

    it("extracts birthLat as positive decimal degrees (North hemisphere)", () => {
      expect(records[0].birthLat).toBeCloseTo(33.749, 2);
    });

    it("extracts birthLng as negative decimal degrees (West hemisphere)", () => {
      expect(records[0].birthLng).toBeCloseTo(-84.388, 2);
    });
  });

  describe("multi-record fixture (Zen + Roger)", () => {
    let records: SFchtRecord[];

    beforeAll(() => {
      records = parseSFcht(b64ToBuffer(MULTI_RECORD_B64));
    });

    it("returns two records from multi-record SFcht file", () => {
      expect(records).toHaveLength(2);
    });

    it("second record: extracts name", () => {
      expect(records[1].name).toBe("Roger");
    });

    it("second record: extracts birthDate", () => {
      expect(records[1].birthDate).toBe("1981-01-13");
    });

    it("second record: extracts birthTime", () => {
      expect(records[1].birthTime).toBe("08:45");
    });

    it("second record: extracts utcOffsetHours as negative for AST (Brazil)", () => {
      expect(records[1].utcOffsetHours).toBeCloseTo(-4, 1);
    });

    it("second record: extracts birthPlace", () => {
      expect(records[1].birthPlace).toBe("Campo Grande, Brazil");
    });

    it("second record: extracts birthLat as negative (South hemisphere)", () => {
      expect(records[1].birthLat).toBeCloseTo(-20.465, 2);
    });

    it("second record: extracts birthLng as negative (West hemisphere)", () => {
      expect(records[1].birthLng).toBeCloseTo(-54.622, 2);
    });
  });
});
