// src/prosemirror/extensions/nodes/HardBreakExtension.ts
import { panic } from "better-result";
import { expectHardBreakAttrs } from "../../attrs/index.js";
import { createNodeExtension } from "../create.js";
var HardBreakExtension = createNodeExtension({
  name: "hardBreak",
  schemaNodeName: "hardBreak",
  nodeSpec: {
    inline: true,
    group: "inline",
    attrs: {
      sourceElement: { default: null },
      breakType: { default: null },
      clear: { default: null }
    },
    selectable: false,
    parseDOM: [
      {
        tag: "br",
        getAttrs(node) {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          const breakType = node.dataset["docxBreakType"];
          const clear = node.dataset["docxBreakClear"];
          const sourceElement = node.dataset["docxSourceElement"];
          const attrs = {};
          if (sourceElement === "br" || sourceElement === "cr") {
            attrs["sourceElement"] = sourceElement;
          }
          if (breakType === "column" || breakType === "textWrapping") {
            attrs["breakType"] = breakType;
          }
          if (clear === "none" || clear === "left" || clear === "right" || clear === "all") {
            attrs["clear"] = clear;
          }
          return Object.keys(attrs).length > 0 ? attrs : null;
        }
      }
    ],
    toDOM(node) {
      const { sourceElement, breakType, clear } = expectHardBreakAttrs(node);
      const attrs = {};
      if (sourceElement !== undefined) {
        attrs["data-docx-source-element"] = sourceElement;
      }
      if (breakType !== undefined) {
        attrs["data-docx-break-type"] = breakType;
      }
      if (clear !== undefined) {
        attrs["data-docx-break-clear"] = clear;
      }
      return Object.keys(attrs).length > 0 ? ["br", attrs] : ["br"];
    }
  },
  onSchemaReady(ctx) {
    if (!ctx.schema.nodes["hardBreak"]) {
      panic("Missing node type: hardBreak");
    }
    return {
      keyboardShortcuts: {
        "Shift-Enter": (state, dispatch) => {
          if (dispatch) {
            const hardBreakType = state.schema.nodes["hardBreak"] ?? panic("Missing node type: hardBreak");
            dispatch(state.tr.replaceSelectionWith(hardBreakType.create()).scrollIntoView());
          }
          return true;
        }
      }
    };
  }
});
export {
  HardBreakExtension
};
