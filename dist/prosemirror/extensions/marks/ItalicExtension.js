// src/prosemirror/extensions/marks/ItalicExtension.ts
import { panic } from "better-result";
import { createMarkExtension } from "../create.js";
import { toggleMarkForAllScripts } from "./markUtils.js";
var ItalicExtension = createMarkExtension({
  name: "italic",
  schemaMarkName: "italic",
  markSpec: {
    parseDOM: [
      { tag: "i" },
      { tag: "em" },
      {
        style: "font-style",
        getAttrs: (value) => value === "italic" ? null : false
      }
    ],
    toDOM() {
      return ["em", 0];
    }
  },
  onSchemaReady(ctx) {
    const italicType = ctx.schema.marks["italic"];
    if (!italicType) {
      panic("Missing mark type: italic");
    }
    const toggleItalic = toggleMarkForAllScripts(italicType, "italic");
    return {
      commands: {
        toggleItalic: () => toggleItalic
      },
      keyboardShortcuts: {
        "Mod-i": toggleItalic
      }
    };
  }
});
export {
  ItalicExtension
};
