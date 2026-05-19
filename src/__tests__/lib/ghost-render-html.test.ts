import { describe, expect, it } from "vitest";
import { renderGhostHtml } from "@/lib/ghost/renderGhostHtml";

describe("renderGhostHtml", () => {
  it("keeps prose editable while wrapping Starchart widgets as separate HTML cards", () => {
    const html = renderGhostHtml({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Draft title" }] },
        { type: "paragraph", content: [{ type: "text", text: "Editable paragraph" }] },
        { type: "chartBlock", attrs: { personId: "person-1", chartLabel: "Natal" } },
        { type: "paragraph", content: [{ type: "text", text: "More prose" }] },
      ],
    }, "https://starchart.example");

    expect(html).toContain("<h2>Draft title</h2>");
    expect(html).toContain("<p>Editable paragraph</p>");
    expect(html).toContain("<!--kg-card-begin: html-->");
    expect(html).toContain("starchart-ghost-card");
    expect(html).not.toContain(".starchart-ghost-card img,");
    expect(html).not.toContain(".starchart-ghost-card svg {");
    expect(html).toContain("chart-block");
    expect(html).toContain('src="https://starchart.example/api/people/person-1/chart-svg"');
    expect(html).toContain("<!--kg-card-end: html-->");
    expect(html).toContain("<p>More prose</p>");
  });

  it("scopes Place callout icon sizing without globally resizing chart SVGs", () => {
    const html = renderGhostHtml({
      type: "doc",
      content: [
        {
          type: "placeCallout",
          attrs: { placeName: "Mexico City", lines: "No ACG lines" },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Neutral ground." }] }],
        },
      ],
    }, "https://starchart.example");

    expect(html).toContain(".starchart-ghost-card .place-callout-header svg");
    expect(html).toContain("max-width: 1em !important");
    expect(html).toContain("Mexico City");
    expect(html).not.toContain(".starchart-ghost-card img,");
  });

  it("flattens prose output groups into regular editable Ghost prose", () => {
    const html = renderGhostHtml({
      type: "doc",
      content: [
        {
          type: "proseOutputGroup",
          attrs: { kind: "major-aspects", title: "Major aspects" },
          content: [
            { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Major aspects" }] },
            { type: "paragraph", content: [{ type: "text", text: "Sun square Moon" }] },
          ],
        },
      ],
    }, "https://starchart.example");

    expect(html).toContain("<h3>Major aspects</h3>");
    expect(html).toContain("<p>Sun square Moon</p>");
    expect(html).not.toContain("prose-output-group");
    expect(html).not.toContain("kg-card-begin");
  });
});
