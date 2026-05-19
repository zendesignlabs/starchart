"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { type Editor } from "@tiptap/core";
import {
  Rows3,
  Columns3,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Minus,
} from "lucide-react";

type Props = {
  editor: Editor | null;
};

type OpenMenu = null | "row" | "column";

export function TableToolbar({ editor }: Props) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const inTable =
    editor?.isActive("table") ||
    editor?.isActive("tableRow") ||
    editor?.isActive("tableCell") ||
    editor?.isActive("tableHeader");

  const updatePos = useCallback(() => {
    if (!editor || !inTable) {
      setPos(null);
      return;
    }

    const { node } = editor.view.domAtPos(editor.state.selection.from);
    const tableEl = (node instanceof HTMLElement ? node : node.parentElement)?.closest("table");
    if (!tableEl) {
      setPos(null);
      return;
    }

    const scrollParent = tableEl.closest(".overflow-y-auto") || tableEl.closest("main");
    if (!scrollParent) {
      setPos(null);
      return;
    }

    const tableRect = tableEl.getBoundingClientRect();
    const parentRect = scrollParent.getBoundingClientRect();

    setPos({
      top: tableRect.top - parentRect.top + scrollParent.scrollTop - 44,
      left: tableRect.left - parentRect.left,
    });
  }, [editor, inTable]);

  useEffect(() => {
    updatePos();
  }, [updatePos, editor?.state.selection]);

  // Close menu on click outside
  useEffect(() => {
    if (!openMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [openMenu]);

  if (!editor || !inTable || !pos) return null;

  const prevent = (e: React.MouseEvent) => e.preventDefault();

  const runAndClose = (fn: () => void) => {
    fn();
    setOpenMenu(null);
  };

  const btnBase =
    "px-2.5 py-1.5 text-xs font-bold hover:bg-background-secondary transition-colors flex items-center gap-1.5";

  const menuItemBase =
    "w-full px-3 py-2 text-sm text-left hover:bg-background-secondary transition-colors flex items-center gap-2";

  return (
    <div
      ref={toolbarRef}
      className="absolute z-30"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={prevent}
    >
      {/* Main toolbar */}
      <div className="flex items-center bg-background-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A]">
        {/* Row dropdown trigger */}
        <button
          onMouseDown={prevent}
          onClick={() => setOpenMenu(openMenu === "row" ? null : "row")}
          className={`${btnBase} border-r-2 border-border-black ${openMenu === "row" ? "bg-accent-yellow" : ""}`}
          title="Row options"
        >
          <Rows3 className="w-3.5 h-3.5" />
          Row
        </button>

        {/* Column dropdown trigger */}
        <button
          onMouseDown={prevent}
          onClick={() => setOpenMenu(openMenu === "column" ? null : "column")}
          className={`${btnBase} border-r-2 border-border-black ${openMenu === "column" ? "bg-accent-yellow" : ""}`}
          title="Column options"
        >
          <Columns3 className="w-3.5 h-3.5" />
          Column
        </button>

        {/* Header toggle */}
        <button
          onMouseDown={prevent}
          onClick={() => editor.chain().focus().toggleHeaderRow().run()}
          data-active={String(editor.isActive("tableHeader"))}
          className={`${btnBase} border-r-2 border-border-black data-[active=true]:bg-accent-yellow`}
          title="Toggle header row"
        >
          Header
        </button>

        {/* Delete table */}
        <button
          onMouseDown={prevent}
          onClick={() => editor.chain().focus().deleteTable().run()}
          className="px-2 py-1.5 hover:bg-[#FF0000] hover:text-white transition-colors"
          title="Delete table"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Row dropdown menu */}
      {openMenu === "row" && (
        <div className="absolute top-full left-0 mt-1 bg-background-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] min-w-[160px] py-1">
          <button
            onMouseDown={prevent}
            onClick={() => runAndClose(() => editor.chain().focus().addRowBefore().run())}
            className={menuItemBase}
          >
            <ArrowUp className="w-4 h-4 text-text-secondary" />
            Insert above
          </button>
          <button
            onMouseDown={prevent}
            onClick={() => runAndClose(() => editor.chain().focus().addRowAfter().run())}
            className={menuItemBase}
          >
            <ArrowDown className="w-4 h-4 text-text-secondary" />
            Insert below
          </button>
          <div className="border-t-2 border-border-black my-1" />
          <button
            onMouseDown={prevent}
            onClick={() => runAndClose(() => editor.chain().focus().deleteRow().run())}
            className={`${menuItemBase} hover:bg-[#FF0000]/10 text-[#CC0000]`}
          >
            <Minus className="w-4 h-4" />
            Delete row
          </button>
        </div>
      )}

      {/* Column dropdown menu */}
      {openMenu === "column" && (
        <div className="absolute top-full mt-1 bg-background-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] min-w-[170px] py-1" style={{ left: 70 }}>
          <button
            onMouseDown={prevent}
            onClick={() => runAndClose(() => editor.chain().focus().addColumnBefore().run())}
            className={menuItemBase}
          >
            <ArrowLeft className="w-4 h-4 text-text-secondary" />
            Insert left
          </button>
          <button
            onMouseDown={prevent}
            onClick={() => runAndClose(() => editor.chain().focus().addColumnAfter().run())}
            className={menuItemBase}
          >
            <ArrowRight className="w-4 h-4 text-text-secondary" />
            Insert right
          </button>
          <div className="border-t-2 border-border-black my-1" />
          <button
            onMouseDown={prevent}
            onClick={() => runAndClose(() => editor.chain().focus().deleteColumn().run())}
            className={`${menuItemBase} hover:bg-[#FF0000]/10 text-[#CC0000]`}
          >
            <Minus className="w-4 h-4" />
            Delete column
          </button>
        </div>
      )}
    </div>
  );
}
