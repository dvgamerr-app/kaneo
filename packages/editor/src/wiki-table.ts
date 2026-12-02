import { Table, TableRow } from "@tiptap/extension-table";
import { DOMSerializer, type Schema } from "@tiptap/pm/model";

const colors = new Set(["blue", "green", "amber", "rose"]);

export const WikiTableRow = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      color: {
        default: null,
        parseHTML: (element) => {
          const color = element.getAttribute("data-wiki-color");
          return color && colors.has(color) ? color : null;
        },
        renderHTML: ({ color }) =>
          colors.has(color) ? { "data-wiki-color": color } : {},
      },
    };
  },
});

export function createWikiTable() {
  let schema: Schema;
  return Table.extend({
    onBeforeCreate(event) {
      this.parent?.(event);
      schema = this.editor.schema;
    },
    renderMarkdown(node, helpers, context) {
      // GFM cannot preserve row colors, resized columns, or a headerless first row.
      const needsHtml = node.content?.some(
        (row, index) =>
          row.attrs?.color ||
          row.content?.some(
            (cell) =>
              cell.attrs?.colwidth ||
              cell.attrs?.colspan > 1 ||
              cell.attrs?.rowspan > 1 ||
              (index === 0 && cell.type !== "tableHeader") ||
              (index > 0 && cell.type === "tableHeader") ||
              (cell.content?.length ?? 0) > 1,
          ),
      );
      if (!needsHtml) return this.parent!(node, helpers, context);
      const table = DOMSerializer.fromSchema(schema).serializeNode(
        schema.nodeFromJSON(node),
      ) as HTMLElement;
      return table.outerHTML;
    },
  });
}
