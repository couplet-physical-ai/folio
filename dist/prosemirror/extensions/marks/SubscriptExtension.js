// src/prosemirror/extensions/marks/SubscriptExtension.ts
import { panic } from "better-result";
import { canonicalRunFormatting } from "../../canonicalCommands.js";
import { createMarkExtension } from "../create.js";
import {
  isMarkActive,
  toggleDocumentMark,
  withRunFormattingLock
} from "./markUtils.js";
var SubscriptExtension = createMarkExtension({
  name: "subscript",
  schemaMarkName: "subscript",
  markSpec: {
    excludes: "superscript",
    parseDOM: [{ tag: "sub" }],
    toDOM() {
      return ["sub", 0];
    }
  },
  onSchemaReady(ctx) {
    const subscriptType = ctx.schema.marks["subscript"];
    if (!subscriptType) {
      panic("Missing mark type: subscript");
    }
    return {
      commands: {
        toggleSubscript: () => withRunFormattingLock(toggleDocumentMark(subscriptType), (state) => canonicalRunFormatting(state, {
          vertAlign: isMarkActive(state, subscriptType) ? null : "subscript"
        }))
      }
    };
  }
});
export {
  SubscriptExtension
};
