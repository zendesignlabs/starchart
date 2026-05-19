import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/**
 * Pulls every image file out of a paste/drop transfer. Screenshots from
 * macOS/Windows arrive in `items` with no `files` entry, so we must check both.
 */
function extractImageFiles(transfer: DataTransfer | null): File[] {
  if (!transfer) return [];
  const out: File[] = [];
  for (const f of Array.from(transfer.files ?? [])) {
    if (ALLOWED.has(f.type)) out.push(f);
  }
  for (const item of Array.from(transfer.items ?? [])) {
    if (item.kind !== "file") continue;
    if (!ALLOWED.has(item.type)) continue;
    const f = item.getAsFile();
    if (f && !out.some((existing) => existing === f)) out.push(f);
  }
  return out;
}

async function uploadOne(file: File): Promise<{ url: string; alt: string } | null> {
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await fetch("/api/images", { method: "POST", body: fd });
    if (!res.ok) return null;
    return (await res.json()) as { url: string; alt: string };
  } catch {
    return null;
  }
}

/**
 * Insert the image immediately using a local blob URL so the user sees it on
 * the next frame. The upload runs in the background; when it lands, we walk
 * the doc to find the node whose `src` matches the blob URL and swap it to
 * the permanent R2 URL. On failure we delete the node so the doc doesn't
 * carry a blob URL that won't survive a reload.
 */
function insertOptimistic(view: EditorView, file: File): string {
  const blobUrl = URL.createObjectURL(file);
  const alt = file.name.replace(/\.[^.]+$/, "");
  const node = view.state.schema.nodes.imageBlock.create({
    src: blobUrl,
    alt,
    caption: "",
  });
  view.dispatch(view.state.tr.replaceSelectionWith(node));
  return blobUrl;
}

function findNodeBySrc(view: EditorView, src: string): { from: number; to: number } | null {
  let foundFrom = -1;
  let foundTo = -1;
  view.state.doc.descendants((node, pos) => {
    if (foundFrom !== -1) return false;
    if (node.type.name === "imageBlock" && node.attrs.src === src) {
      foundFrom = pos;
      foundTo = pos + node.nodeSize;
      return false;
    }
    return true;
  });
  return foundFrom === -1 ? null : { from: foundFrom, to: foundTo };
}

async function uploadAndSwap(view: EditorView, file: File, blobUrl: string) {
  const result = await uploadOne(file);
  const slot = findNodeBySrc(view, blobUrl);
  if (!slot) {
    // User deleted the node mid-upload — nothing to update.
    URL.revokeObjectURL(blobUrl);
    return;
  }
  if (!result) {
    // Failed: remove the optimistic node.
    view.dispatch(view.state.tr.delete(slot.from, slot.to));
    URL.revokeObjectURL(blobUrl);
    return;
  }
  // Update src to the permanent URL. setNodeMarkup keeps the node in place so
  // the cursor and surrounding content are untouched.
  const node = view.state.doc.nodeAt(slot.from);
  if (!node) {
    URL.revokeObjectURL(blobUrl);
    return;
  }
  view.dispatch(
    view.state.tr.setNodeMarkup(slot.from, undefined, {
      ...node.attrs,
      src: result.url,
      alt: result.alt || node.attrs.alt,
    })
  );
  // Revoke after the next paint so the browser's already-decoded blob image
  // stays visible until the new <img src> resolves. 1s is plenty.
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

function handleFiles(view: EditorView, files: File[]) {
  for (const file of files) {
    const blobUrl = insertOptimistic(view, file);
    void uploadAndSwap(view, file, blobUrl);
  }
}

/**
 * Paste/drop image files into the editor. Inserts an `imageBlock` node
 * immediately with a local blob URL; the upload runs in the background and
 * silently swaps the `src` to the permanent R2 URL when complete.
 *
 * Only intercepts when the transfer actually contains image files — HTML and
 * text pastes pass through to ProseMirror's default handler so users can
 * still paste rich text or copied editor blocks.
 */
export const ImagePasteUpload = Extension.create({
  name: "imagePasteUpload",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("imagePasteUpload"),
        props: {
          handlePaste: (view, event) => {
            const files = extractImageFiles(event.clipboardData);
            if (files.length === 0) return false;
            event.preventDefault();
            handleFiles(view, files);
            return true;
          },
          handleDrop: (view, event) => {
            const dt = (event as DragEvent).dataTransfer;
            const files = extractImageFiles(dt);
            if (files.length === 0) return false;
            event.preventDefault();
            const coords = {
              left: (event as DragEvent).clientX,
              top: (event as DragEvent).clientY,
            };
            const pos = view.posAtCoords(coords);
            if (pos) {
              try {
                const $pos = view.state.doc.resolve(pos.pos);
                view.dispatch(
                  view.state.tr.setSelection(TextSelection.near($pos))
                );
              } catch {
                // fall through — insert at current selection
              }
            }
            handleFiles(view, files);
            return true;
          },
        },
      }),
    ];
  },
});
