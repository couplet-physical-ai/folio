// src/prosemirror/extensions/core/TextExtension.ts
import { createNodeExtension } from "../create.js";
var TextExtension = createNodeExtension({
  name: "text",
  schemaNodeName: "text",
  nodeSpec: {
    group: "inline"
  }
});
export {
  TextExtension
};
