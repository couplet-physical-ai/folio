// src/prosemirror/textBoxHostParagraph.ts
import { expectTextBoxAttrs } from "./attrs/index.js";
var hostParagraphs = new WeakMap;
var textBoxHostParagraph = (textBox) => {
  const cached = hostParagraphs.get(textBox);
  if (cached !== undefined) {
    return cached ?? undefined;
  }
  const host = expectTextBoxAttrs(textBox)._docxHostParagraph;
  const paragraph = host ? textBox.type.schema.nodes["paragraph"]?.create(host) : undefined;
  hostParagraphs.set(textBox, paragraph ?? null);
  return paragraph;
};
export {
  textBoxHostParagraph
};
