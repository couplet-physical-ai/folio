// src/prosemirror/extensions/nodes/PreservedXmlExtension.ts
import { expectPreservedXmlAttrs } from "../../attrs/index.js";
import { PRESERVED_XML_LEVELS } from "../../schema/nodes.js";
import { createNodeExtension } from "../create.js";
var PRESERVED_XML_NODE_NAME = "preservedXml";
var PreservedXmlExtension = createNodeExtension({
  name: PRESERVED_XML_NODE_NAME,
  schemaNodeName: PRESERVED_XML_NODE_NAME,
  nodeSpec: {
    inline: true,
    group: "inline",
    atom: true,
    marks: "_",
    selectable: false,
    attrs: {
      xml: {},
      text: { default: "" },
      level: { default: PRESERVED_XML_LEVELS.run },
      foldedListNumber: { default: undefined }
    },
    parseDOM: [
      {
        tag: "span[data-docx-preserved-xml]",
        getAttrs(node) {
          if (!(node instanceof HTMLElement)) {
            return false;
          }
          const xml = node.dataset["docxPreservedXml"];
          if (xml === undefined || xml === "") {
            return false;
          }
          const level = node.dataset["docxPreservedLevel"] === PRESERVED_XML_LEVELS.inline ? PRESERVED_XML_LEVELS.inline : PRESERVED_XML_LEVELS.run;
          return { xml, text: node.dataset["docxPreservedText"] ?? "", level };
        }
      }
    ],
    toDOM(node) {
      const { xml, text, level, foldedListNumber } = expectPreservedXmlAttrs(node);
      if (foldedListNumber) {
        return ["span", { contenteditable: "false" }];
      }
      return [
        "span",
        {
          "data-docx-preserved-xml": xml,
          "data-docx-preserved-level": level,
          ...text === "" ? {} : { "data-docx-preserved-text": text },
          contenteditable: "false"
        },
        text
      ];
    }
  }
});
export {
  PRESERVED_XML_NODE_NAME,
  PreservedXmlExtension
};
