// src/docx/server/templatePlan/documentProperties.ts
import { panic, Result } from "better-result";
import { normalizeAppVersionInExtendedProperties } from "../../appVersionNormalization.js";
import { getLocalName, getTextContent } from "../../xmlParser.js";
import { appendToXmlRoot } from "../../xmlRootInsertion.js";
import {
  readPartText
} from "./package.js";
import {
  elementChildren,
  escapeXmlText,
  rangeOf,
  readRawPart,
  spliceXml
} from "./xml.js";
var XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
var PROPERTIES_ROOTS = {
  coreProperties: {
    name: "coreProperties",
    namespace: "http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  },
  extendedProperties: {
    name: "Properties",
    namespace: "http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"
  }
};
var readProperties = async (pkg, kind) => {
  const path = pkg.propertiesPath(kind);
  const xml = await readPartText(pkg, path);
  if (path === null || Result.isError(xml) || xml.value === null) {
    return null;
  }
  const root = readRawPart(path, xml.value)?.root;
  const { name, namespace } = PROPERTIES_ROOTS[kind];
  return root !== undefined && getLocalName(root.name) === name && root.namespaceUri === namespace ? { path, xml: xml.value, root } : null;
};
var companiesOf = ({ root }) => elementChildren(root).filter(({ name, namespaceUri }) => getLocalName(name) === "Company" && namespaceUri === root.namespaceUri);
var emptyProperties = (kind) => {
  const { name, namespace } = PROPERTIES_ROOTS[kind];
  return `<${name} xmlns="${namespace}"/>`;
};
var rootMarkup = ({ xml, root }, dropped) => {
  const sourceRange = (element) => rangeOf(element) ?? panic("A parsed element must have a source range.");
  const { start, end } = sourceRange(root);
  return spliceXml(xml, [
    { start: 0, end: start, newXml: "" },
    ...dropped.map((element) => ({ ...sourceRange(element), newXml: "" })),
    { start: end, end: xml.length, newXml: "" }
  ]) ?? panic("Dropping properties must preserve XML ranges.");
};
var extendedProperties = (source, template) => {
  const company = companiesOf(template).map((element) => getTextContent(element)).find((text) => text.trim() !== "");
  if (company === undefined) {
    return source === null ? emptyProperties("extendedProperties") : rootMarkup(source, []);
  }
  const { name, namespace } = PROPERTIES_ROOTS.extendedProperties;
  return appendToXmlRoot(source === null ? emptyProperties("extendedProperties") : rootMarkup(source, companiesOf(source)), {
    rootName: source?.root.name ?? name,
    markup: `<Company xmlns="${namespace}">${escapeXmlText(company)}</Company>`
  });
};
var outputDocumentProperties = async ({
  source,
  template
}) => {
  const parts = new Map;
  const core = await readProperties(template, "coreProperties");
  if (core !== null) {
    const stated = await readProperties(source, "coreProperties");
    parts.set(core.path, `${XML_DECLARATION}${stated === null ? emptyProperties("coreProperties") : rootMarkup(stated, [])}`);
  }
  const extended = await readProperties(template, "extendedProperties");
  if (extended !== null) {
    const stated = await readProperties(source, "extendedProperties");
    parts.set(extended.path, `${XML_DECLARATION}${normalizeAppVersionInExtendedProperties(extendedProperties(stated, extended))}`);
  }
  return parts;
};
export {
  outputDocumentProperties
};
