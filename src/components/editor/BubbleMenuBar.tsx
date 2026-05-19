"use client";

import { useState } from "react";
import { type Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import { Bold, Italic, Strikethrough, Highlighter, Code, Link, Library, List, ListOrdered } from "lucide-react";
import { SaveToLibraryModal } from "./SaveToLibraryModal";

type Props = {
  editor: Editor | null;
};

export function BubbleMenuBar({ editor }: Props) {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);

  if (!editor) return null;

  const handleLinkSubmit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      editor.chain().focus().setLink({ href: linkUrl }).run();
      setShowLinkInput(false);
      setLinkUrl("");
    }
    if (e.key === "Escape") {
      setShowLinkInput(false);
      setLinkUrl("");
    }
  };

  return (
    <>
      <BubbleMenu editor={editor}>
        <div className="flex items-center bg-background-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] max-w-[90vw]">
          <button
            aria-label="Bold"
            onClick={() => editor.chain().focus().toggleBold().run()}
            data-active={String(editor.isActive("bold"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <Bold className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          <button
            aria-label="Italic"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            data-active={String(editor.isActive("italic"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <Italic className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          <button
            aria-label="Strikethrough"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            data-active={String(editor.isActive("strike"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <Strikethrough className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          <button
            aria-label="Bullet List"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            data-active={String(editor.isActive("bulletList"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <List className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          <button
            aria-label="Numbered List"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            data-active={String(editor.isActive("orderedList"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <ListOrdered className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          <button
            aria-label="Highlight"
            onClick={() => editor.chain().focus().toggleHighlight().run()}
            data-active={String(editor.isActive("highlight"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <Highlighter className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          <button
            aria-label="Code"
            onClick={() => editor.chain().focus().toggleCode().run()}
            data-active={String(editor.isActive("code"))}
            className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
          >
            <Code className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>

          {showLinkInput ? (
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={handleLinkSubmit}
              placeholder="https://..."
              className="border-l-4 border-border-black text-sm px-2 py-1 bg-background-primary outline-none w-48 font-medium"
              autoFocus
            />
          ) : (
            <button
              aria-label="Link"
              onClick={() => setShowLinkInput(true)}
              data-active={String(editor.isActive("link"))}
              className="p-2 sm:p-1.5 border-r-2 border-border-black hover:bg-background-secondary transition-colors data-[active=true]:bg-accent-yellow data-[active=true]:text-text-primary"
            >
              <Link className="h-5 w-5 sm:h-4 sm:w-4" />
            </button>
          )}

          <button
            aria-label="Save to Library"
            onClick={() => setShowSaveModal(true)}
            className="p-2 sm:p-1.5 bg-accent-pink text-text-primary border-l-4 border-border-black hover:opacity-80 transition-opacity"
          >
            <Library className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </BubbleMenu>

      {showSaveModal && (
        <SaveToLibraryModal
          isOpen={showSaveModal}
          onClose={() => setShowSaveModal(false)}
          editor={editor}
        />
      )}
    </>
  );
}
