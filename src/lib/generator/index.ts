// ─── Generator Entry Point ────────────────────────────────────────────────────
//
// Orchestrates API fetching and delegates to assembler/template functions.
// For Phase 10 this produces a minimal scaffold document proving the pipeline
// works end-to-end. Phases 11-12 will add full section templates.

import type { MacroRecord, AcgLine } from "./types";
import type { ParanHitInfo } from "./paran-helpers";
import { natalTemplate } from "./natal-template";
import { relocationTemplate } from "./relocation-template";
import { solarReturnTemplate } from "./solar-return-template";

/**
 * Generate a TipTap document scaffold for a natal or relocation report.
 *
 * Fetches chart data, macros, and ACG lines in parallel, then assembles a
 * minimal but valid TipTap JSON document and saves it via PATCH.
 *
 * @param reportId     - Report DB id to save to
 * @param reportType   - "NATAL" or "RELOCATION"
 * @param personId     - Person DB id
 * @param personName   - Display name for labels
 * @param location     - Required for RELOCATION, optional for NATAL
 */
export async function generateReport(
  reportId: string,
  reportType: "NATAL" | "RELOCATION" | "SOLAR_RETURN",
  personId: string,
  personName: string,
  location?: { lat: number; lng: number; name: string }
): Promise<{ doc: { type: "doc"; content: unknown[] }; title: string | null }> {
  // ── 1. Fetch all required data in parallel ─────────────────────────────────
  const [chartDataRes, macrosRes, acgLinesRes, personRes, paransRes] = await Promise.all([
    fetch(`/api/people/${personId}/chart-data`),
    fetch(`/api/macros`),
    fetch(`/api/maps/lines/${personId}`),
    fetch(`/api/people/${personId}`),
    fetch(`/api/parans/${personId}`),
  ]);

  const chartData = await chartDataRes.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const macrosData: any[] = await macrosRes.json();
  const acgLinesData = await acgLinesRes.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const personData: any = personRes.ok ? await personRes.json() : null;

  // ── 2. Normalize data ──────────────────────────────────────────────────────
  const allMacros: MacroRecord[] = (macrosData ?? []).map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (m: any) => ({
      id: m.id,
      title: m.title,
      triggerKey: m.triggerKey ?? "",
      contentJson: m.contentJson ?? { type: "doc", content: [] },
      tags: m.tags ?? {},
    })
  );

  // ACG lines for map pre-population (Phase 11-12 templates also use these)
  const acgLines: AcgLine[] = acgLinesData?.lines ?? [];

  // Birth location from person record (used for natal map centering)
  const birthLat: number | null = personData?.birthLat ?? null;
  const birthLng: number | null = personData?.birthLng ?? null;
  const chartDataAt: string | null = personData?.updatedAt ?? null;

  // Paran contacts from paran endpoint (gracefully empty on 404 or error)
  const paransData = paransRes.ok ? await paransRes.json() : null;
  const paranHits: ParanHitInfo[] = paransData?.parans ?? [];

  // ── 3. Build document via template dispatch ────────────────────────────────
  let nodes: unknown[];
  if (reportType === "SOLAR_RETURN") {
    // Fetch SR-specific data (chart positions + natal chart for overlay)
    const srDataRes = await fetch(`/api/reports/${reportId}/sr-data`);
    const srData = srDataRes.ok ? await srDataRes.json() : null;

    if (!srData) {
      nodes = [{ type: "paragraph", content: [{ type: "text", text: "Error: Could not load Solar Return chart data. Please try regenerating." }] }];
    } else {
      nodes = await solarReturnTemplate({
        reportId,
        reportType: "SOLAR_RETURN",
        personId,
        personName,
        chartDataAt,
        chartData: srData.srChartData,
        acgLines,
        allMacros,
        location,
        birthLat,
        birthLng,
        paranHits,
        srReturnDateUTC: srData.srReturnDateUTC,
        srReturnLat: srData.srReturnLat,
        srReturnLng: srData.srReturnLng,
        srReturnLocationLabel: srData.srReturnLocationLabel,
        srReturnYear: srData.srReturnYear,
        natalChartData: srData.natalChartData,
      });
    }
  } else if (reportType === "NATAL") {
    nodes = await natalTemplate({
      reportId,
      reportType,
      personId,
      personName,
      chartDataAt,
      chartData,
      acgLines,
      allMacros,
      location,
      birthLat,
      birthLng,
      paranHits,
    });
  } else {
    nodes = await relocationTemplate({
      reportId,
      reportType,
      personId,
      personName,
      chartDataAt,
      chartData,
      acgLines,
      allMacros,
      location,
      birthLat,
      birthLng,
      paranHits,
    });
  }

  // ── 4. Promote first H1 to report title ────────────────────────────────────
  let extractedTitle: string | null = null;
  const first = nodes[0] as { type?: string; attrs?: { level?: number }; content?: Array<{ type?: string; text?: string }> } | undefined;
  if (first?.type === "heading" && first.attrs?.level === 1) {
    extractedTitle = (first.content ?? []).map((c) => c?.text ?? "").join("").trim() || null;
    if (extractedTitle) nodes = nodes.slice(1);
  }

  const doc: { type: "doc"; content: unknown[] } = {
    type: "doc",
    content: nodes,
  };

  // ── 5. Save generated content (and title if extracted) ─────────────────────
  const patchBody: Record<string, unknown> = { contentJson: doc };
  if (extractedTitle) patchBody.title = extractedTitle;
  await fetch(`/api/reports/${reportId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patchBody),
  });

  return { doc, title: extractedTitle };
}
