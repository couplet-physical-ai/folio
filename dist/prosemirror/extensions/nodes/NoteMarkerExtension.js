// src/prosemirror/extensions/nodes/NoteMarkerExtension.ts
import { expectNoteMarkerAttrs } from "../../../internal/noteMarkerAttrs.js";
import { createNodeExtension } from "../create.js";
import { INLINE_ANCHOR_DOM_STYLE } from "./inlineAnchorDom.js";
var NOTE_MARKER_NODE_NAME = "noteMarker";
var NoteMarkerExtension = createNodeExtension({
  name: NOTE_MARKER_NODE_NAME,
  schemaNodeName: NOTE_MARKER_NODE_NAME,
  nodeSpec: {
    inline: true,
    group: "inline",
    atom: true,
    marks: "_",
    selectable: false,
    attrs: { kind: {} },
    parseDOM: [
      {
        tag: "span[data-docx-note-marker]",
        getAttrs(node) {
          if (!(node instanceof HTMLElement))
            return false;
          const kind = node.dataset["docxNoteMarker"];
          return kind === "footnote" || kind === "endnote" ? { kind } : false;
        }
      }
    ],
    toDOM(node) {
      const { kind } = expectNoteMarkerAttrs(node);
      return [
        "span",
        {
          "data-docx-note-marker": kind,
          "aria-hidden": "true",
          contenteditable: "false",
          style: INLINE_ANCHOR_DOM_STYLE
        }
      ];
    }
  }
});
export {
  NOTE_MARKER_NODE_NAME,
  NoteMarkerExtension
};
