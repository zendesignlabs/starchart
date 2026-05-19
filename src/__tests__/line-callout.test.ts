import { describe, it, expect } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { LineCallout } from "@/components/editor/extensions/LineCallout";

describe("LineCallout keyboard behavior", () => {
  function createEditor(content: Record<string, unknown>) {
    return new Editor({
      extensions: [StarterKit, LineCallout],
      content,
    });
  }

  it("preserves an empty line callout and exits it when pressing Enter inside it", () => {
    const editor = createEditor({
      type: "doc",
      content: [
        {
          type: "lineCallout",
          attrs: { planet: "venus", lineType: "IC", cities: "Oslo" },
          content: [{ type: "paragraph" }],
        },
        { type: "paragraph", content: [{ type: "text", text: "After" }] },
      ],
    });

    editor.commands.setTextSelection(2);
    expect(editor.commands.keyboardShortcut("Enter")).toBe(true);

    const json = editor.getJSON();
    expect(json.content?.[0]?.type).toBe("lineCallout");
    expect(json.content?.[0]?.content).toHaveLength(1);
    expect(json.content?.[1]?.type).toBe("paragraph");
    expect(json.content?.[2]?.type).toBe("paragraph");

    editor.destroy();
  });

  it("still splits non-empty callout paragraphs normally", () => {
    const editor = createEditor({
      type: "doc",
      content: [
        {
          type: "lineCallout",
          attrs: { planet: "venus", lineType: "IC", cities: "Oslo" },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }],
        },
      ],
    });

    editor.commands.setTextSelection(7);
    expect(editor.commands.keyboardShortcut("Enter")).toBe(true);

    let json = editor.getJSON();
    expect(json.content?.[0]?.type).toBe("lineCallout");
    expect(json.content?.[0]?.content).toHaveLength(2);

    expect(editor.commands.keyboardShortcut("Enter")).toBe(true);
    json = editor.getJSON();
    expect(json.content?.[0]?.type).toBe("lineCallout");
    expect(json.content?.[0]?.content).toHaveLength(1);
    expect(json.content?.[1]?.type).toBe("paragraph");

    editor.destroy();
  });
});
