// src/prosemirror/extensions/features/BidiShortcutExtension.ts
import { Plugin } from "prosemirror-state";
import { setParagraphDirection } from "../core/ParagraphExtension.js";
import { createExtension } from "../create.js";
import { Priority } from "../types.js";
import { createBidiShortcutController } from "./bidiShortcutController.js";
var BidiShortcutExtension = createExtension({
  name: "bidiShortcut",
  priority: Priority.High,
  onSchemaReady(_ctx) {
    const controller = createBidiShortcutController();
    return {
      plugins: [
        new Plugin({
          props: {
            handleKeyDown(_view, event) {
              controller.handleKeyDown(event);
              return false;
            },
            handleDOMEvents: {
              keyup(view, event) {
                const direction = controller.handleKeyUp(event);
                if (!direction) {
                  return false;
                }
                setParagraphDirection(direction)(view.state, view.dispatch);
                return false;
              }
            }
          }
        })
      ]
    };
  }
});
export {
  BidiShortcutExtension
};
