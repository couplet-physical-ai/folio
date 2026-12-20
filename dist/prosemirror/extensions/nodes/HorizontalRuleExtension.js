// src/prosemirror/extensions/nodes/HorizontalRuleExtension.ts
import { createNodeExtension } from "../create.js";
var HorizontalRuleExtension = createNodeExtension({
  name: "horizontalRule",
  schemaNodeName: "horizontalRule",
  nodeSpec: {
    group: "block",
    parseDOM: [{ tag: "hr" }],
    toDOM() {
      return ["hr"];
    }
  }
});
export {
  HorizontalRuleExtension
};
