// src/prosemirror/extensions/marks/SuperscriptExtension.ts
import { panic } from "better-result";
import { canonicalRunFormatting } from "../../canonicalCommands.js";
import { createMarkExtension } from "../create.js";
import {
  isMarkActive,
  toggleDocumentMark,
  withRunFormattingLock
} from "./markUtils.js";
var SuperscriptExtension = createMarkExtension({
  name: "superscript",
  schemaMarkName: "superscript",
  markSpec: {
    excludes: "subscript",
    parseDOM: [{ tag: "sup" }],
    toDOM() {
      return ["sup", 0];
    }
  },
  onSchemaReady(ctx) {
    const superscriptType = ctx.schema.marks["superscript"];
    if (!superscriptType) {
      panic("Missing mark type: superscript");
    }
    return {
      commands: {
        toggleSuperscript: () => withRunFormattingLock(toggleDocumentMark(superscriptType), (state) => canonicalRunFormatting(state, {
          vertAlign: isMarkActive(state, superscriptType) ? null : "superscript"
        }))
      }
    };
  }
});
export {
  SuperscriptExtension
};
