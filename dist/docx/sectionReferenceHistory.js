// src/docx/sectionReferenceHistory.ts
import { TaggedError } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  findChildrenByNamespaceUri,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var SECTION_REFERENCE_HISTORY_NAMESPACE = "urn:stella:folio:section-reference-history:1";
var HISTORY_NAMESPACES = new Set([
  SECTION_REFERENCE_HISTORY_NAMESPACE
]);
var InvalidSectionReferenceHistoryErrorBase = TaggedError("InvalidSectionReferenceHistoryError");

class InvalidSectionReferenceHistoryError extends InvalidSectionReferenceHistoryErrorBase {
}
var invalidHistory = () => {
  throw new InvalidSectionReferenceHistoryError({
    message: "Invalid section reference revision history."
  });
};
var parseSectionReferenceHistory = (change) => {
  const histories = findChildrenByNamespaceUri(change, HISTORY_NAMESPACES, "previousReferences");
  const history = histories.at(0);
  if (!history)
    return;
  if (histories.length !== 1)
    return invalidHistory();
  const headers = [];
  const footers = [];
  for (const child of getChildElements(history)) {
    if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""))
      return invalidHistory();
    const name = getLocalName(child.name);
    if (name !== "headerReference" && name !== "footerReference")
      return invalidHistory();
    const type = getAttributeByNamespaceUri(child, WORDPROCESSINGML_NAMESPACE_URIS, "type");
    const rId = getAttributeByNamespaceUri(child, OFFICE_RELATIONSHIP_NAMESPACE_URIS, "id");
    if (type !== "default" && type !== "first" && type !== "even" || !rId || rId.trim() !== rId) {
      return invalidHistory();
    }
    const references = name === "headerReference" ? headers : footers;
    if (references.some((reference) => reference.type === type))
      return invalidHistory();
    references.push({ type, rId });
  }
  return {
    ...headers.length > 0 && { headerReferences: headers },
    ...footers.length > 0 && { footerReferences: footers }
  };
};
var serializeSectionReferenceHistory = (references) => {
  if (references === undefined)
    return "";
  const serializeReferences = (kind, values) => {
    if (new Set(values.map(({ type }) => type)).size !== values.length)
      return invalidHistory();
    return values.map(({ type, rId }) => {
      if (!rId || rId.trim() !== rId)
        return invalidHistory();
      return `<w:${kind}Reference w:type="${type}" r:id="${escapeXmlAttribute(rId)}"/>`;
    }).join("");
  };
  const content = serializeReferences("header", references.headerReferences ?? []) + serializeReferences("footer", references.footerReferences ?? []);
  return `<frh:previousReferences xmlns:frh="${SECTION_REFERENCE_HISTORY_NAMESPACE}" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="frh" mc:PreserveElements="frh:previousReferences">${content}</frh:previousReferences>`;
};
var sectionReferenceSelection = (properties) => ({
  ...properties.headerReferences !== undefined && {
    headerReferences: properties.headerReferences
  },
  ...properties.footerReferences !== undefined && {
    footerReferences: properties.footerReferences
  }
});
var sectionReferenceHistory = ({
  previous,
  target
}) => {
  const before = sectionReferenceSelection(previous);
  return canonicalJson(before) === canonicalJson(sectionReferenceSelection(target)) ? undefined : before;
};
export {
  InvalidSectionReferenceHistoryError,
  parseSectionReferenceHistory,
  sectionReferenceHistory,
  sectionReferenceSelection,
  serializeSectionReferenceHistory
};
