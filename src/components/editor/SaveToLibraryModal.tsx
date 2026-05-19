"use client";

import { useState, useEffect } from "react";
import { type Editor } from "@tiptap/core";
import { X, AlertTriangle } from "lucide-react";
import type { MacroCategory } from "@/types/macro";

type TiptapNode = { type: string; attrs?: Record<string, unknown>; content?: TiptapNode[] }

export function stripMacroBlockNodes(doc: TiptapNode): TiptapNode {
  if (!doc.content) return doc
  const cleaned: TiptapNode[] = doc.content.flatMap((node) => {
    if (node.type === 'macroBlock') {
      const snapshot = node.attrs?.contentSnapshot as TiptapNode | null
      return snapshot?.content ?? []
    }
    if (node.content) {
      return [{ ...node, content: stripMacroBlockNodes(node).content }]
    }
    return [node]
  })
  return { ...doc, content: cleaned }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
}

type Props = {
  isOpen: boolean;
  onClose: () => void;
  editor: Editor;
};

export function SaveToLibraryModal({ isOpen, onClose, editor }: Props) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MacroCategory>("planet_angle");
  const [triggerKey, setTriggerKey] = useState("");
  const [hasMacroWarning, setHasMacroWarning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const { from, to } = editor.state.selection;

    // Pre-fill title from first 6 words of selection
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    const words = selectedText.trim().split(/\s+/).filter(Boolean).slice(0, 6);
    setTitle(words.join(" "));

    // Check for macroBlock nodes in selection
    let foundMacroBlock = false;
    editor.state.doc.nodesBetween(from, to, (node) => {
      if (node.type.name === "macroBlock") {
        foundMacroBlock = true;
      }
    });
    setHasMacroWarning(foundMacroBlock);

    // Reset other fields
    setCategory("planet_angle");
    setTriggerKey("");
    setError(null);
  }, [isOpen, editor]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    // Auto-generate trigger key from title if not provided
    const effectiveTriggerKey = triggerKey.trim() || slugify(title);

    setIsSaving(true);
    setError(null);

    try {
      const { from, to } = editor.state.selection;
      const rawContentJson = editor.state.doc.cut(from, to).toJSON();
      const contentJson = hasMacroWarning ? stripMacroBlockNodes(rawContentJson) : rawContentJson;

      const res = await fetch("/api/macros", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          triggerKey: effectiveTriggerKey,
          contentJson,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save macro");
      }

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save macro");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Save to Library"
    >
      <div className="bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] w-full max-w-md mx-4 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-text-primary font-['Space_Grotesk'] uppercase">
            Save to Library
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 border-4 border-border-black bg-background-primary text-text-primary hover:bg-background-secondary transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* MacroBlock warning */}
        {hasMacroWarning && (
          <div className="flex items-start gap-2 p-3 mb-4 bg-accent-yellow border-4 border-border-black text-sm text-text-primary">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              Selection contains an interpretation block. The existing interpretation will be
              stripped from the saved content.
            </span>
          </div>
        )}

        {/* Form */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-text-secondary mb-1">
              Title <span className="text-[#FF0000]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSave(); }}
              className="w-full px-3 py-1.5 text-sm border-4 border-border-black bg-background-primary outline-none font-medium focus:bg-background-secondary"
              placeholder="Library entry title"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MacroCategory)}
              className="w-full px-3 py-1.5 text-sm border-4 border-border-black bg-background-primary outline-none font-medium focus:bg-background-secondary"
            >
              <option value="planet_line">Planet Line</option>
              <option value="angle">Angle</option>
              <option value="planet_angle">Planet + Angle</option>
              <option value="paran">Paran</option>
              <option value="houses">House</option>
              <option value="planet">Planet</option>
              <option value="sign">Sign</option>
              <option value="lunation">Lunation</option>
              <option value="foundations">Foundations</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary mb-1">
              Trigger Key
            </label>
            <input
              type="text"
              value={triggerKey}
              onChange={(e) => setTriggerKey(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSave(); }}
              className="w-full px-3 py-1.5 text-sm border-4 border-border-black bg-background-primary outline-none font-mono font-medium focus:bg-background-secondary"
              placeholder={slugify(title) || "auto-generated from title"}
            />
            <p className="text-xs text-text-secondary mt-1">
              Optional — auto-generated from title if left blank
            </p>
          </div>
        </div>

        {/* Error */}
        {error && (
          <p className="mt-3 text-xs text-[#FF0000] font-bold">{error}</p>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm border-4 border-border-black bg-background-primary text-text-primary hover:bg-background-secondary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 text-sm bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
