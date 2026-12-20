// src/prosemirror/extensions/features/EmptyParagraphFormatExtension.ts
import { Plugin } from "prosemirror-state";
import { expectParagraphAttrs } from "../../attrs/index.js";
import { createPluginKeyOwner } from "../../pluginKeyOwner.js";
import { stripParagraphMarkOnlyFormatting } from "../../runStyleFormatting.js";
import { createExtension } from "../create.js";
import { textFormattingToMarks } from "../marks/markUtils.js";
var emptyParagraphFormatKey = createPluginKeyOwner("emptyParagraphFormat");
var FONT_ONLY_DEFAULTS = new Set(["fontFamily", "fontSize"]);
function hasNonFontDefaults(dtf) {
  return Object.entries(dtf).some(([property, value]) => value !== undefined && !FONT_ONLY_DEFAULTS.has(property));
}
function markStatedFormatting(para) {
  const mark = expectParagraphAttrs(para)._originalFormatting?.runProperties;
  if (!mark)
    return;
  const { styleId: _styleId, ...stated } = stripParagraphMarkOnlyFormatting(mark) ?? {};
  return Object.keys(stated).length > 0 ? stated : undefined;
}
function createEmptyParagraphFormatPlugin() {
  return new Plugin({
    key: emptyParagraphFormatKey.createKey(),
    appendTransaction(transactions, _oldState, newState) {
      if (!transactions.some((t) => t.selectionSet || t.docChanged)) {
        return null;
      }
      const { selection } = newState;
      if (!selection.empty) {
        return null;
      }
      if (newState.storedMarks !== null) {
        return null;
      }
      const para = selection.$from.parent;
      if (para.type.name !== "paragraph" || para.content.size !== 0) {
        return null;
      }
      const dtf = expectParagraphAttrs(para).defaultTextFormatting;
      const stated = markStatedFormatting(para);
      if (!dtf || !hasNonFontDefaults(dtf) && stated === undefined) {
        return null;
      }
      const { schema } = newState;
      const marks = stated === undefined ? textFormattingToMarks(dtf, schema) : textFormattingToMarks(dtf, schema, {
        overrideFormatting: stated,
        directFormatting: stated
      });
      if (dtf.styleId) {
        marks.push(schema.mark("characterStyle", { styleId: dtf.styleId }));
      }
      if (marks.length === 0) {
        return null;
      }
      const tr = newState.tr.setStoredMarks(marks);
      tr.setMeta("addToHistory", false);
      return tr;
    }
  });
}
var EmptyParagraphFormatExtension = createExtension({
  name: "emptyParagraphFormat",
  onSchemaReady() {
    return {
      plugins: [createEmptyParagraphFormatPlugin()]
    };
  }
});
export {
  EmptyParagraphFormatExtension,
  emptyParagraphFormatKey
};
