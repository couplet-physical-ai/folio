// src/prosemirror/plugins/documentStyleState.ts
import {
  EMPTY_BUILT_IN_STYLE_INDEX
} from "../../docx/builtInStyles.js";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
var documentStylesKey = createPluginKeyOwner("documentStyles");
function getDocumentStyleResolver(state) {
  return documentStylesKey.getState(state) ?? null;
}
function getDocumentStyleDefinitions(state) {
  if (documentStylesKey.get(state) === undefined) {
    return null;
  }
  const resolver = getDocumentStyleResolver(state);
  return {
    get: (styleId) => resolver?.getStyle(styleId),
    paragraphStyles: () => resolver?.getParagraphStyles() ?? []
  };
}
function getDocumentBuiltInStyles(state) {
  return getDocumentStyleResolver(state)?.builtInStyles ?? EMPTY_BUILT_IN_STYLE_INDEX;
}
export {
  documentStylesKey,
  getDocumentBuiltInStyles,
  getDocumentStyleDefinitions,
  getDocumentStyleResolver
};
