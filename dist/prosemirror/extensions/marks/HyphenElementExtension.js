// src/prosemirror/extensions/marks/HyphenElementExtension.ts
import { HYPHEN_ELEMENT_MARK_NAME } from "../../conversion/hyphenTextCarriers.js";
import { expectHyphenElementMarkAttrs } from "../../hyphenElementAttrs.js";
import { createMarkExtension } from "../create.js";
var HYPHEN_ELEMENT_ATTRIBUTE = "data-docx-hyphen-element";
var CANONICAL_HYPHEN_ELEMENT_ID = /^(?:0|[1-9]\d*)$/u;
var HyphenElementExtension = createMarkExtension({
  name: HYPHEN_ELEMENT_MARK_NAME,
  schemaMarkName: HYPHEN_ELEMENT_MARK_NAME,
  markSpec: (options) => ({
    attrs: { id: {} },
    inclusive: false,
    parseDOM: [
      {
        tag: `span[${HYPHEN_ELEMENT_ATTRIBUTE}]`,
        getAttrs(dom) {
          const rawId = dom.getAttribute(HYPHEN_ELEMENT_ATTRIBUTE);
          if (rawId === null || !CANONICAL_HYPHEN_ELEMENT_ID.test(rawId)) {
            return false;
          }
          const id = Number(rawId);
          return Number.isSafeInteger(id) ? { id } : false;
        }
      }
    ],
    toDOM(mark) {
      const { id } = expectHyphenElementMarkAttrs(mark);
      return [
        "span",
        {
          [HYPHEN_ELEMENT_ATTRIBUTE]: String(id),
          ...options.getInternalClipboardToken ? {
            "data-docx-internal-clipboard": options.getInternalClipboardToken()
          } : {}
        },
        0
      ];
    }
  })
});
export {
  HyphenElementExtension
};
