// src/prosemirror/extensions/nodes/MathExtension.ts
import { expectMathAttrs } from "../../attrs/index.js";
import { createNodeExtension } from "../create.js";
var MathExtension = createNodeExtension({
  name: "math",
  schemaNodeName: "math",
  nodeSpec: {
    inline: true,
    group: "inline",
    atom: true,
    selectable: true,
    attrs: {
      display: { default: "inline" },
      ommlXml: { default: "" },
      plainText: { default: "" }
    },
    parseDOM: [
      {
        tag: "span.docx-math",
        getAttrs(dom) {
          return {
            display: dom.dataset["display"] ?? "inline",
            ommlXml: dom.dataset["ommlXml"] ?? "",
            plainText: dom.textContent
          };
        }
      }
    ],
    toDOM(node) {
      const attrs = expectMathAttrs(node);
      const display = attrs.display ?? "inline";
      const ommlXml = attrs.ommlXml;
      const plainText = attrs.plainText ?? "";
      const text = plainText || "[equation]";
      return [
        "span",
        {
          class: `docx-math docx-math-${display}`,
          "data-display": display,
          "data-omml-xml": ommlXml,
          style: 'font-style: italic; font-family: "Cambria Math", "Latin Modern Math", serif; ' + "background: rgba(200,200,255,0.1); padding: 0 2px; border-radius: 2px;"
        },
        text
      ];
    }
  }
});
export {
  MathExtension
};
