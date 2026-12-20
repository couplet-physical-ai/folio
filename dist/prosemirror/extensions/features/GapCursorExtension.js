// src/prosemirror/extensions/features/GapCursorExtension.ts
import { gapCursor } from "prosemirror-gapcursor";
import { createExtension } from "../create.js";
var GapCursorExtension = createExtension({
  name: "gapCursor",
  onSchemaReady(_ctx) {
    return {
      plugins: [gapCursor()]
    };
  }
});
export {
  GapCursorExtension
};
