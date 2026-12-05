import type { Editor } from "@tiptap/core";
import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { GripVertical, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { WikiRowMenu, type RowAction } from "./wiki-row-menu";

type Target = {
  pos: number;
  row: number | null;
  left: number;
  top: number;
  rect: DOMRect;
};
const dragType = "application/x-kaneo-wiki-block";

function nodeAtSafe(doc: ProseMirrorNode, pos: number) {
  return pos >= 0 && pos <= doc.content.size ? doc.nodeAt(pos) : null;
}

export function WikiBlockControls({ editor }: { editor: Editor }) {
  const { t } = useTranslation();
  const [target, setTarget] = useState<Target | null>(null);
  const [menu, setMenu] = useState(false);
  const dragging = useRef<{ pos: number; doc: typeof editor.state.doc } | null>(
    null,
  );
  const controls = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dom = editor.view.dom;
    function locate(event: MouseEvent) {
      const el = event.target instanceof Element ? event.target : null;
      const block = el?.closest(".ProseMirror > *");
      if (!block || block.parentElement !== dom) return null;
      // Plugin previews under code blocks are widgets, not blocks.
      if (block.classList.contains("kaneo-code-block-widget")) return null;
      const pos = editor.view.posAtDOM(
        dom,
        Array.prototype.indexOf.call(dom.children, block),
      );
      const row = el?.closest("tr");
      const rect = (row ?? block).getBoundingClientRect();
      return {
        pos,
        row: row ? editor.view.posAtDOM(row, 0) - 1 : null,
        left: Math.max(2, rect.left - (row ? 60 : 40)),
        top: rect.top,
        rect,
      };
    }
    function move(event: MouseEvent) {
      if (
        menu ||
        dragging.current ||
        controls.current?.contains(event.target as Node)
      )
        return;
      const next = locate(event);
      setTarget((old) =>
        old &&
        next &&
        old.pos === next.pos &&
        old.row === next.row &&
        old.left === next.left &&
        old.top === next.top
          ? old
          : next,
      );
    }
    function over(event: DragEvent) {
      if (dragging.current && locate(event)) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      }
    }
    function drop(event: DragEvent) {
      const source = dragging.current;
      const dest = locate(event);
      if (!source || !dest) return;
      event.preventDefault();
      event.stopPropagation();
      dragging.current = null;
      if (source.doc !== editor.state.doc || source.pos === dest.pos) return;
      const node = source.doc.nodeAt(source.pos);
      const end = source.doc.nodeAt(dest.pos);
      if (!node || !end) return;
      const block = editor.view.nodeDOM(dest.pos);
      if (!(block instanceof Element)) return;
      const rect = block.getBoundingClientRect();
      const at =
        event.clientY < rect.top + rect.height / 2
          ? dest.pos
          : dest.pos + end.nodeSize;
      const tr = editor.state.tr.delete(source.pos, source.pos + node.nodeSize);
      editor.view.dispatch(tr.insert(tr.mapping.map(at), node));
      setTarget(null);
    }
    const hide = () => {
      if (!menu) setTarget(null);
    };
    const resetTarget = () => {
      setTarget(null);
      setMenu(false);
    };
    // Any new document, saved or loaded with setContent, moves every position.
    const resetOnDocChange = ({
      transaction,
    }: {
      transaction: Transaction;
    }) => {
      if (transaction.docChanged) resetTarget();
    };
    editor.on("transaction", resetOnDocChange);
    document.addEventListener("mousemove", move);
    window.addEventListener("scroll", hide, true);
    dom.addEventListener("dragover", over, true);
    dom.addEventListener("drop", drop, true);
    return () => {
      editor.off("transaction", resetOnDocChange);
      document.removeEventListener("mousemove", move);
      window.removeEventListener("scroll", hide, true);
      dom.removeEventListener("dragover", over, true);
      dom.removeEventListener("drop", drop, true);
    };
  }, [editor, menu]);
  if (!target) return null;
  const block = nodeAtSafe(editor.state.doc, target.pos);
  const row =
    target.row !== null ? nodeAtSafe(editor.state.doc, target.row) : null;
  const rowPos = target.row;
  function rowAction(action: RowAction) {
    if (rowPos === null || !row || row.type.name !== "tableRow") return;
    const tr = editor.state.tr;
    if (action === "duplicate")
      editor.view.dispatch(tr.insert(rowPos + row.nodeSize, row));
    else if (action === "clear") {
      const cells = row.content.content.map((cell) => {
        return cell.type.createAndFill(cell.attrs)!;
      });
      editor.view.dispatch(
        tr.replaceWith(
          rowPos + 1,
          rowPos + row.nodeSize - 1,
          Fragment.fromArray(cells),
        ),
      );
    } else {
      editor.view.dispatch(
        tr.setSelection(TextSelection.near(tr.doc.resolve(rowPos + 2))),
      );
      const chain = editor.chain().focus();
      if (action === "above") chain.addRowBefore().run();
      if (action === "below") chain.addRowAfter().run();
      if (action === "delete") chain.deleteRow().run();
    }
  }
  return (
    <div
      ref={controls}
      className="fixed z-20 flex items-center rounded bg-background text-muted-foreground shadow-sm"
      style={{ top: target.top, left: target.left }}
    >
      <button
        type="button"
        className="p-0.5 hover:text-foreground"
        aria-label={t("common:wiki.addBlock")}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (!block) return;
          const at = target.pos + block.nodeSize;
          editor
            .chain()
            .insertContentAt(at, {
              type: "paragraph",
              content: [{ type: "text", text: "/" }],
            })
            .setTextSelection(at + 2)
            .focus()
            .run();
        }}
      >
        <Plus size={16} />
      </button>
      <button
        type="button"
        draggable
        aria-label={t("common:wiki.dragBlock")}
        className="cursor-grab p-0.5"
        onDragStart={(e) => {
          dragging.current = { pos: target.pos, doc: editor.state.doc };
          e.dataTransfer.setData(dragType, String(target.pos));
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          dragging.current = null;
        }}
      >
        <GripVertical size={16} />
      </button>
      {row && rowPos !== null && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none fixed border border-blue-500"
            style={{
              top: target.top,
              left: target.rect.left,
              width: target.rect.width,
              height: target.rect.height,
            }}
          />
          <WikiRowMenu
            open={menu}
            onOpenChange={setMenu}
            onAction={rowAction}
            color={row.attrs.color}
            onColor={(color) =>
              editor.view.dispatch(
                editor.state.tr.setNodeAttribute(rowPos, "color", color),
              )
            }
          />
        </>
      )}
    </div>
  );
}
