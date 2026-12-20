// src/prosemirror/alternateContentAttrs.ts
import { canonicalJson } from "../utils/canonicalJson.js";
var ALTERNATE_CONTENT_ATTR = "_docxAlternateContent";
var nodeFingerprint = (node) => {
  const { [ALTERNATE_CONTENT_ATTR]: _captured, ...attrs } = node.attrs;
  return canonicalJson({ attrs, content: node.content.toJSON() });
};
var nodeAttributesFingerprint = (node) => {
  const { [ALTERNATE_CONTENT_ATTR]: _captured, ...attrs } = node.attrs;
  return canonicalJson(attrs);
};
var withAlternateContent = (node, xml, source) => {
  if (xml === undefined) {
    return node;
  }
  const alternateContent = {
    xml,
    fingerprint: nodeFingerprint(node),
    ...source === undefined ? {} : {
      attributesFingerprint: nodeAttributesFingerprint(node),
      shapeFingerprint: source.verbatimFingerprint,
      structureFingerprint: source.verbatimStructureFingerprint
    }
  };
  return node.type.create({ ...node.attrs, [ALTERNATE_CONTENT_ATTR]: alternateContent }, node.content, node.marks);
};
var editedAlternateContent = (node, captured) => captured?.attributesFingerprint === nodeAttributesFingerprint(node) ? captured : undefined;
var unchangedAlternateContentXml = (node, captured) => captured !== undefined && captured.fingerprint === nodeFingerprint(node) ? captured.xml : undefined;
export {
  editedAlternateContent,
  unchangedAlternateContentXml,
  withAlternateContent
};
