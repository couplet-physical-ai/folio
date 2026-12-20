// src/prosemirror/extensions/nodes/SymbolExtension.ts
import { isOoxmlSymbolCharacter } from "@stll/docx-core/model";
import { displayOoxmlSymbolCharacter } from "../../../utils/ooxmlSymbol.js";
import { expectSymbolAttrs } from "../../attrs/index.js";
import { createNodeExtension } from "../create.js";
var escapeCssString = (value) => value.replaceAll("\\", "\\\\").replaceAll('"', "\\\"").replaceAll(`
`, "\\a ").replaceAll("\r", "\\d ").replaceAll("\f", "\\c ");
var SymbolExtension = createNodeExtension({
  name: "symbol",
  schemaNodeName: "symbol",
  nodeSpec: {
    inline: true,
    group: "inline",
    atom: true,
    marks: "_",
    attrs: {
      font: {},
      char: {}
    },
    selectable: false,
    parseDOM: [
      {
        tag: "span[data-docx-symbol-char][data-docx-symbol-font]",
        getAttrs(node) {
          if (!(node instanceof HTMLElement)) {
            return false;
          }
          const font = node.dataset["docxSymbolFont"];
          const char = node.dataset["docxSymbolChar"];
          if (!font || font.trim() === "" || !char || !isOoxmlSymbolCharacter(char)) {
            return false;
          }
          return { font, char };
        }
      }
    ],
    toDOM(node) {
      const { font, char } = expectSymbolAttrs(node);
      const decoded = displayOoxmlSymbolCharacter(font, char);
      return [
        "span",
        {
          "data-docx-symbol-char": char,
          "data-docx-symbol-font": font,
          style: `font-family: "${escapeCssString(font)}", sans-serif;`
        },
        decoded ?? "�"
      ];
    }
  }
});
export {
  SymbolExtension
};
