// src/prosemirror/extensions/features/PasteCleanupExtension.ts
import { Plugin } from "prosemirror-state";
import { pasteWithoutFormatting } from "../../commands/pastePlainText.js";
import { createExtension } from "../create.js";
import { Priority } from "../types.js";
import {
  cleanPastedHtml,
  removeUnpairedBookmarkBoundaries,
  removeUnpairedMoveRangeBoundaries
} from "./pasteCleanup.js";
import { withoutPastedCellSections } from "./pastedCellSections.js";
import { retargetPastedHeadingStyles } from "./pastedHeadingStyles.js";
import {
  flattenPastedHtmlLists,
  numberPastedHtmlLists
} from "./pastedHtmlLists.js";
var PasteCleanupExtension = createExtension({
  name: "pasteCleanup",
  priority: Priority.Highest,
  onSchemaReady(_context, options) {
    const plugin = new Plugin({
      props: {
        transformPastedHTML(html) {
          const internalClipboardToken = options.getInternalClipboardToken?.();
          return flattenPastedHtmlLists(cleanPastedHtml(html, {
            ...internalClipboardToken ? { internalClipboardToken } : {}
          }));
        },
        transformPasted: (slice, view) => numberPastedHtmlLists(retargetPastedHeadingStyles(withoutPastedCellSections(removeUnpairedMoveRangeBoundaries(removeUnpairedBookmarkBoundaries(slice), {
          doc: view.state.doc,
          replaced: view.state.selection
        }), view), view), view)
      }
    });
    return {
      plugins: [plugin],
      keyboardShortcuts: {
        "Mod-Alt-v": pasteWithoutFormatting
      }
    };
  }
});
export {
  PasteCleanupExtension
};
