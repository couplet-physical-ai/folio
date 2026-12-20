// src/prosemirror/extensions/nodes/PreservedBlockExtension.ts
import { Plugin } from "prosemirror-state";
import {
  expectPreservedBlockAttrs,
  readPreservedBlockAttrs
} from "../../attrs/index.js";
import { createNodeExtension } from "../create.js";
var PRESERVED_BLOCK_NODE_NAME = "preservedBlock";
var isUnwritable = (node) => {
  const attrs = readPreservedBlockAttrs(node);
  return !attrs.ok || attrs.value.xml === "";
};
var collectUnwritableBlocks = (doc) => {
  const unwritable = [];
  doc.descendants((node, position) => {
    if (node.type.name !== PRESERVED_BLOCK_NODE_NAME) {
      return true;
    }
    if (isUnwritable(node)) {
      unwritable.push({ position, node });
    }
    return false;
  });
  return unwritable;
};
var PreservedBlockExtension = createNodeExtension({
  name: PRESERVED_BLOCK_NODE_NAME,
  schemaNodeName: PRESERVED_BLOCK_NODE_NAME,
  nodeSpec: {
    group: "block",
    atom: true,
    selectable: false,
    attrs: {
      xml: {},
      readerText: { default: null }
    },
    parseDOM: [
      {
        tag: "div[data-docx-preserved-block]",
        getAttrs(dom) {
          if (!(dom instanceof HTMLElement)) {
            return false;
          }
          const xml = dom.dataset["docxPreservedBlock"];
          return xml === undefined || xml === "" ? false : { xml };
        }
      }
    ],
    toDOM(node) {
      const { xml } = expectPreservedBlockAttrs(node);
      return [
        "div",
        {
          "data-docx-preserved-block": xml,
          "aria-hidden": "true",
          contenteditable: "false",
          style: "display: none;"
        }
      ];
    }
  },
  onSchemaReady: () => ({
    plugins: [
      new Plugin({
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some(({ docChanged }) => docChanged)) {
            return null;
          }
          const unwritable = collectUnwritableBlocks(newState.doc);
          if (unwritable.length === 0) {
            return null;
          }
          const transaction = newState.tr;
          for (const { node, position } of unwritable.toSorted((first, second) => second.position - first.position)) {
            transaction.delete(position, position + node.nodeSize);
          }
          return transaction;
        }
      })
    ]
  })
});
export {
  PRESERVED_BLOCK_NODE_NAME,
  PreservedBlockExtension
};
