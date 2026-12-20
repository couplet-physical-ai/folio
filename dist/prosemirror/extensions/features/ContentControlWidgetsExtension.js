// src/prosemirror/extensions/features/ContentControlWidgetsExtension.ts
import { createContentControlWidgetsPlugin } from "../../plugins/contentControlWidgets.js";
import { createExtension } from "../create.js";
var ContentControlWidgetsExtension = createExtension({
  name: "contentControlWidgets",
  onSchemaReady(_ctx) {
    return {
      plugins: [createContentControlWidgetsPlugin()]
    };
  }
});
export {
  ContentControlWidgetsExtension
};
