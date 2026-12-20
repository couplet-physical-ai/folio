// src/docx/paraIdAttribute.ts
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import {
  getAttributeByNamespaceUri,
  NAMESPACES,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var PARA_ID_NAMESPACE_URIS = new Set([
  NAMESPACES.w14,
  NAMESPACES.w15,
  OOXML_NAMESPACES.w16cex.uri
]);
var CONVENTIONAL_PARA_ID_PREFIXES = ["w14", "w15", "w16cex"];
var paraIdValuedAttribute = (element, localName) => {
  const byUri = getAttributeByNamespaceUri(element, PARA_ID_NAMESPACE_URIS, localName);
  if (byUri !== null) {
    return byUri;
  }
  for (const prefix of CONVENTIONAL_PARA_ID_PREFIXES) {
    const literal = element.attributes?.[`${prefix}:${localName}`];
    if (literal !== undefined) {
      return String(literal);
    }
  }
  const inWordprocessingml = getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, localName);
  if (inWordprocessingml !== null) {
    return inWordprocessingml;
  }
  const literalW = element.attributes?.[`w:${localName}`];
  return literalW === undefined ? undefined : String(literalW);
};
var paraIdAttribute = (element) => paraIdValuedAttribute(element, "paraId");
var paraIdParentAttribute = (element) => paraIdValuedAttribute(element, "paraIdParent");
var textIdAttribute = (element) => paraIdValuedAttribute(element, "textId");
var ordinalsById = (identities) => {
  const byId = new Map;
  for (const identity of identities) {
    if (identity.type === "anonymous") {
      continue;
    }
    byId.set(identity.paraId, byId.has(identity.paraId) ? null : identity.ordinal);
  }
  return byId;
};
var alignParagraphOrdinals = (base, revised) => {
  if (base.length !== revised.length) {
    return { consistent: false, sharedOrdinals: 0 };
  }
  const baseOrdinals = ordinalsById(base);
  const revisedOrdinals = ordinalsById(revised);
  let sharedOrdinals = 0;
  for (const [paraId, baseOrdinal] of baseOrdinals) {
    const revisedOrdinal = revisedOrdinals.get(paraId);
    if (revisedOrdinal === undefined) {
      continue;
    }
    if (baseOrdinal === null || revisedOrdinal === null || baseOrdinal !== revisedOrdinal) {
      return { consistent: false, sharedOrdinals: 0 };
    }
    sharedOrdinals += 1;
  }
  return { consistent: true, sharedOrdinals };
};
var resolveParagraphIdentities = ({
  sourceParaIds,
  serializedParaIds
}) => {
  const sourceIdentities = sourceParaIds.map((paraId, ordinal) => paraId === undefined ? { type: "anonymous", ordinal } : { type: "authored", paraId, ordinal });
  const sourceIds = new Set(sourceParaIds.filter((paraId) => paraId !== undefined));
  const identities = serializedParaIds.map((paraId, ordinal) => {
    if (paraId === undefined) {
      return { type: "anonymous", ordinal };
    }
    return sourceIds.has(paraId) ? { type: "authored", paraId, ordinal } : { type: "minted", paraId, ordinal };
  });
  return {
    identities,
    ordinalsAligned: alignParagraphOrdinals(sourceIdentities, identities).consistent
  };
};
export {
  PARA_ID_NAMESPACE_URIS,
  alignParagraphOrdinals,
  paraIdAttribute,
  paraIdParentAttribute,
  resolveParagraphIdentities,
  textIdAttribute
};
