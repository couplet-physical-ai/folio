// src/prosemirror/inlineWrapperStack.ts
import { panic, Result } from "better-result";
import { readInlineWrapperStack } from "./attrs/index.js";
var INLINE_WRAPPER_STACK_ATTRIBUTE = "data-inline-wrapper";
var taggedLayer = (kind, layer) => {
  const canonical = {
    kind,
    element: layer.element
  };
  if (layer.uri !== undefined) {
    canonical.uri = layer.uri;
  }
  if (layer.propertiesXml !== undefined) {
    canonical.propertiesXml = layer.propertiesXml;
  }
  return canonical;
};
var inlineWrapperLayer = (layer) => {
  switch (layer.kind) {
    case "bidi":
      return layer.direction === undefined ? { kind: "bidi", control: layer.control } : { kind: "bidi", control: layer.control, direction: layer.direction };
    case "smartTag":
      return taggedLayer("smartTag", layer);
    case "customXml":
      return taggedLayer("customXml", layer);
    default: {
      panic(`Unsupported inline wrapper layer: ${JSON.stringify(layer)}`);
    }
  }
};
var inlineWrapperMember = (layer, content) => ({
  ...inlineWrapperLayer(layer),
  type: "inlineWrapper",
  content
});
var inlineWrapperStack = (layers) => layers.length === 0 ? null : layers.map(inlineWrapperLayer);
var serializeInlineWrapperStack = (stack) => JSON.stringify(stack);
var inlineWrapperStackKey = (stack) => stack.length === 0 ? "" : serializeInlineWrapperStack(stack.map(inlineWrapperLayer));
var parseInlineWrapperStack = (serialized) => {
  if (!serialized) {
    return null;
  }
  const parsed = Result.try(() => JSON.parse(serialized));
  if (parsed.isErr()) {
    return null;
  }
  const stack = readInlineWrapperStack(parsed.value);
  return stack.ok ? stack.value.map(inlineWrapperLayer) : null;
};
export {
  INLINE_WRAPPER_STACK_ATTRIBUTE,
  inlineWrapperLayer,
  inlineWrapperMember,
  inlineWrapperStack,
  inlineWrapperStackKey,
  parseInlineWrapperStack,
  serializeInlineWrapperStack
};
