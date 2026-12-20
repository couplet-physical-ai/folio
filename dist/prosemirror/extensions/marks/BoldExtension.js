// src/prosemirror/extensions/marks/BoldExtension.ts
import { panic } from "better-result";
import { createMarkExtension } from "../create.js";
import { toggleMarkForAllScripts } from "./markUtils.js";
var BoldExtension = createMarkExtension({
  name: "bold",
  schemaMarkName: "bold",
  markSpec: {
    parseDOM: [
      { tag: "strong" },
      {
        tag: "b",
        getAttrs(dom) {
          const fw = dom.style.fontWeight;
          if (fw === "normal" || fw === "400") {
            return false;
          }
          return null;
        }
      },
      {
        style: "font-weight",
        getAttrs: (value) => /^(?:bold(?:er)?|[5-9]\d{2})$/u.test(value) ? null : false
      }
    ],
    toDOM() {
      return ["strong", 0];
    }
  },
  onSchemaReady(ctx) {
    const boldType = ctx.schema.marks["bold"];
    if (!boldType) {
      panic("Missing mark type: bold");
    }
    const toggleBold = toggleMarkForAllScripts(boldType, "bold");
    return {
      commands: {
        toggleBold: () => toggleBold
      },
      keyboardShortcuts: {
        "Mod-b": toggleBold
      }
    };
  }
});
export {
  BoldExtension
};
