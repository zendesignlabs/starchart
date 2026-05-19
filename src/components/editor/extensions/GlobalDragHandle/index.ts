import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, NodeSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/**
 * GlobalDragHandle — shows a ⠿ grip icon in the left margin on hover for any
 * top-level block node. Dragging the grip initiates a ProseMirror node drag
 * so blocks can be reordered visually.
 *
 * Uses position:fixed so the handle floats in the viewport regardless of
 * scroll container nesting.
 */

const DRAG_HANDLE_KEY = new PluginKey("globalDragHandle");

function createDragHandle(): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "global-drag-handle";
  el.setAttribute("draggable", "true");
  el.setAttribute("aria-label", "Drag to reorder");
  el.setAttribute("contenteditable", "false");
  // Six-dot grip icon
  el.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><circle cx="4" cy="2" r="1.25"/><circle cx="10" cy="2" r="1.25"/><circle cx="4" cy="7" r="1.25"/><circle cx="10" cy="7" r="1.25"/><circle cx="4" cy="12" r="1.25"/><circle cx="10" cy="12" r="1.25"/></svg>`;
  return el;
}

/**
 * Given a mouse clientY, find the top-level block node at that vertical position.
 */
function resolveBlockAtCoords(
  view: EditorView,
  clientY: number
): { pos: number; dom: HTMLElement } | null {
  const { doc } = view.state;
  let bestMatch: { pos: number; dom: HTMLElement } | null = null;

  doc.forEach((node, offset) => {
    const dom = view.nodeDOM(offset) as HTMLElement | null;
    if (!dom || !(dom instanceof HTMLElement)) return;
    const rect = dom.getBoundingClientRect();
    if (clientY >= rect.top && clientY <= rect.bottom) {
      bestMatch = { pos: offset, dom };
    }
  });

  return bestMatch;
}

export const GlobalDragHandle = Extension.create({
  name: "globalDragHandle",

  addProseMirrorPlugins() {
    let handle: HTMLButtonElement | null = null;
    let currentBlockPos: number | null = null;
    let hideTimeout: ReturnType<typeof setTimeout> | null = null;

    const showHandle = (
      view: EditorView,
      blockDom: HTMLElement,
      pos: number
    ) => {
      if (!handle) return;
      currentBlockPos = pos;

      const blockRect = blockDom.getBoundingClientRect();
      const editorRect = view.dom.getBoundingClientRect();

      // Fixed position in viewport — left of the editor, aligned to block top
      handle.style.top = `${blockRect.top}px`;
      handle.style.left = `${editorRect.left - 28}px`;
      handle.style.height = `${Math.min(blockRect.height, 40)}px`;
      handle.style.opacity = "1";
      handle.style.pointerEvents = "auto";
    };

    const hideHandle = () => {
      if (!handle) return;
      handle.style.opacity = "0";
      handle.style.pointerEvents = "none";
      currentBlockPos = null;
    };

    return [
      new Plugin({
        key: DRAG_HANDLE_KEY,
        view(editorView) {
          // Skip drag handle on touch devices — drag-to-reorder is impractical
          const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
          if (isTouch) {
            return { update() {}, destroy() {} };
          }

          handle = createDragHandle();
          // Append to body so position:fixed works cleanly
          document.body.appendChild(handle);

          // ── Drag start: set up ProseMirror node selection + drag ──
          handle.addEventListener("dragstart", (e) => {
            if (currentBlockPos === null) return;
            const { state } = editorView;
            const sel = NodeSelection.create(state.doc, currentBlockPos);

            editorView.dispatch(state.tr.setSelection(sel));

            const slice = sel.content();
            e.dataTransfer?.setData("text/plain", "");
            // Tell ProseMirror this is a move-drag of the selected node
            (editorView as unknown as Record<string, unknown>).dragging = {
              slice,
              move: true,
            };
          });

          // ── Keep handle visible when hovering over it ──
          handle.addEventListener("mouseenter", () => {
            if (hideTimeout) {
              clearTimeout(hideTimeout);
              hideTimeout = null;
            }
          });

          handle.addEventListener("mouseleave", () => {
            hideTimeout = setTimeout(hideHandle, 150);
          });

          return {
            update() {
              // noop — positioning happens on mousemove
            },
            destroy() {
              handle?.remove();
              handle = null;
            },
          };
        },

        props: {
          handleDOMEvents: {
            mousemove(view, event) {
              if (hideTimeout) {
                clearTimeout(hideTimeout);
                hideTimeout = null;
              }

              const editorRect = view.dom.getBoundingClientRect();
              const relX = event.clientX - editorRect.left;

              // Only show when mouse is reasonably near the content
              if (relX > editorRect.width + 40) {
                hideTimeout = setTimeout(hideHandle, 150);
                return false;
              }

              const block = resolveBlockAtCoords(view, event.clientY);
              if (block) {
                showHandle(view, block.dom, block.pos);
              } else {
                hideTimeout = setTimeout(hideHandle, 150);
              }

              return false;
            },

            mouseleave() {
              hideTimeout = setTimeout(hideHandle, 300);
              return false;
            },

            drop() {
              // After drop, hide the handle
              setTimeout(hideHandle, 100);
              return false;
            },
          },
        },
      }),
    ];
  },
});
