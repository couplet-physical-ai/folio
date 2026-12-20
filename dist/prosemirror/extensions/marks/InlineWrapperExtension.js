// src/prosemirror/extensions/marks/InlineWrapperExtension.ts
import { panic } from "better-result";
import { expectInlineWrapperMarkAttrs } from "../../attrs/index.js";
import {
  INLINE_WRAPPER_STACK_ATTRIBUTE,
  parseInlineWrapperStack,
  serializeInlineWrapperStack
} from "../../inlineWrapperStack.js";
import { createMarkExtension } from "../create.js";
var INLINE_WRAPPER_MARK_NAME = "inlineWrapper";
var INLINE_WRAPPER_HYPERLINK_ORIGIN_ATTRIBUTE = "data-inline-wrapper-hyperlink-origin";
var TAGGED_ELEMENT_ATTRIBUTES = {
  smartTag: "data-smart-tag-element",
  customXml: "data-custom-xml-element"
};
var layerElement = (layer, attributes) => {
  switch (layer.kind) {
    case "bidi": {
      if (layer.direction !== undefined) {
        attributes["dir"] = layer.direction;
      }
      return [layer.control === "override" ? "bdo" : "span", attributes, 0];
    }
    case "smartTag":
    case "customXml":
      attributes[TAGGED_ELEMENT_ATTRIBUTES[layer.kind]] = layer.element;
      return ["span", attributes, 0];
    default: {
      panic(`Unspelled inline wrapper layer: ${JSON.stringify(layer)}`);
    }
  }
};
var InlineWrapperExtension = createMarkExtension({
  name: INLINE_WRAPPER_MARK_NAME,
  schemaMarkName: INLINE_WRAPPER_MARK_NAME,
  markSpec: {
    attrs: {
      stack: { default: null },
      _docxHyperlinkIndex: { default: null },
      _docxInsideHyperlinkStackStart: { default: null }
    },
    inclusive: false,
    parseDOM: [
      {
        tag: `[${INLINE_WRAPPER_STACK_ATTRIBUTE}]`,
        getAttrs(dom) {
          const stack = parseInlineWrapperStack(dom.getAttribute(INLINE_WRAPPER_STACK_ATTRIBUTE));
          if (stack === null) {
            return false;
          }
          const origin = dom.getAttribute(INLINE_WRAPPER_HYPERLINK_ORIGIN_ATTRIBUTE);
          if (origin === null) {
            return { stack };
          }
          const match = /^(\d+):(\d+)$/u.exec(origin);
          if (match === null) {
            return false;
          }
          const hyperlinkIndex = Number(match[1]);
          const stackStart = Number(match[2]);
          if (!Number.isSafeInteger(hyperlinkIndex) || !Number.isSafeInteger(stackStart) || stackStart >= stack.length) {
            return false;
          }
          return {
            stack,
            _docxHyperlinkIndex: hyperlinkIndex,
            _docxInsideHyperlinkStackStart: stackStart
          };
        }
      }
    ],
    toDOM(mark) {
      const { stack, _docxHyperlinkIndex, _docxInsideHyperlinkStackStart } = expectInlineWrapperMarkAttrs(mark);
      const innermost = stack.at(-1);
      if (innermost === undefined) {
        panic("An inline wrapper mark carries at least one layer");
      }
      const attributes = {
        [INLINE_WRAPPER_STACK_ATTRIBUTE]: serializeInlineWrapperStack(stack)
      };
      if (typeof _docxHyperlinkIndex === "number" && typeof _docxInsideHyperlinkStackStart === "number") {
        attributes[INLINE_WRAPPER_HYPERLINK_ORIGIN_ATTRIBUTE] = `${_docxHyperlinkIndex}:${_docxInsideHyperlinkStackStart}`;
      }
      return layerElement(innermost, attributes);
    }
  }
});
export {
  INLINE_WRAPPER_MARK_NAME,
  InlineWrapperExtension
};
