// src/prosemirror/extensions/features/SelectionTrackerExtension.ts
import { createSelectionTrackerPlugin } from "../../plugins/selectionTracker.js";
import { createExtension } from "../create.js";
var defaultSelectionTrackerOptions = {};
var SelectionTrackerExtension = createExtension({
  name: "selectionTracker",
  defaultOptions: defaultSelectionTrackerOptions,
  onSchemaReady(_ctx, options) {
    return {
      plugins: [createSelectionTrackerPlugin(options.onSelectionChange)]
    };
  }
});
export {
  SelectionTrackerExtension
};
