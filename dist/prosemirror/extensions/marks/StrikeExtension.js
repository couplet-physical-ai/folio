// src/prosemirror/extensions/marks/StrikeExtension.ts
import { panic } from "better-result";
import { canonicalRunFormatting } from "../../canonicalCommands.js";
import { createMarkExtension } from "../create.js";
import {
  isMarkActive,
  toggleDocumentMark,
  withRunFormattingLock
} from "./markUtils.js";
var StrikeExtension = createMarkExtension({
  name: "strike",
  schemaMarkName: "strike",
  markSpec: {
    attrs: {
      double: { default: false }
    },
    parseDOM: [
      { tag: "s" },
      { tag: "strike" },
      {
        style: "text-decoration",
        getAttrs: (value) => value.includes("line-through") ? {} : false
      }
    ],
    toDOM() {
      return ["s", 0];
    }
  },
  onSchemaReady(ctx) {
    const strikeType = ctx.schema.marks["strike"];
    if (!strikeType) {
      panic("Missing mark type: strike");
    }
    return {
      commands: {
        toggleStrike: () => withRunFormattingLock(toggleDocumentMark(strikeType), (state) => {
          const active = isMarkActive(state, strikeType);
          return canonicalRunFormatting(state, {
            strike: active ? null : true,
            doubleStrike: null
          });
        })
      }
    };
  }
});
export {
  StrikeExtension
};
