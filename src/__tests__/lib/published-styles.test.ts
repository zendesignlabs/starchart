import { describe, expect, it } from "vitest";

import { publishedProseStyles } from "@/lib/publishedStyles";

describe("publishedProseStyles", () => {
  it("includes export-safe Starchart selectors for Ghost HTML cards", () => {
    expect(publishedProseStyles).toContain(".prose .line-callout-header");
    expect(publishedProseStyles).toContain(".starchart-export .line-callout-header");
    expect(publishedProseStyles).toContain(".starchart-export .macro-block");
    expect(publishedProseStyles).toContain(".starchart-export blockquote");
    expect(publishedProseStyles).toContain(".starchart-export hr");
  });
});
