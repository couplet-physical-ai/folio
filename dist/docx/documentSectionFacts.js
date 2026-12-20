// src/docx/documentSectionFacts.ts
import { assertXmlResourceLimits } from "@stll/docx-core/xml/limits";
import { parseHeaderFooterType } from "./headerFooterRefParser.js";
import {
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var isWordprocessingElement = (element, localName) => getLocalName(element.name) === localName && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "");
var collectDocumentSectionFacts = (root) => {
  let sectionCount = 0;
  const headerFooterReferences = [];
  const pending = [{ element: root, insidePropertyChange: false }];
  for (let current = pending.pop();current !== undefined; current = pending.pop()) {
    const { element, insidePropertyChange } = current;
    const localName = getLocalName(element.name);
    if (!insidePropertyChange && isWordprocessingElement(element, "sectPr")) {
      sectionCount += 1;
    }
    if ((localName === "headerReference" || localName === "footerReference") && isWordprocessingElement(element, localName)) {
      const rId = getAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, "id");
      if (rId) {
        headerFooterReferences.push({
          element: localName,
          type: parseHeaderFooterType(getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "type")),
          rId
        });
      }
    }
    const childrenInsidePropertyChange = insidePropertyChange || isWordprocessingElement(element, "sectPrChange");
    for (const child of getChildElements(element)) {
      pending.push({
        element: child,
        insidePropertyChange: childrenInsidePropertyChange
      });
    }
  }
  return { sectionCount, headerFooterReferences };
};
var readDocumentSectionFacts = (xml) => {
  assertXmlResourceLimits({ xml });
  return collectDocumentSectionFacts(parseXml(xml));
};
export {
  collectDocumentSectionFacts,
  readDocumentSectionFacts
};
