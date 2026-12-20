// src/prosemirror/extensions/features/DropCursorExtension.ts
import { dropCursor } from "prosemirror-dropcursor";
import { createExtension } from "../create.js";
var DropCursorExtension = createExtension({
  name: "dropCursor",
  onSchemaReady() {
    return {
      plugins: [
        dropCursor({
          color: "var(--doc-primary, #4285f4)",
          width: 2
        })
      ]
    };
  }
});
export {
  DropCursorExtension
};
