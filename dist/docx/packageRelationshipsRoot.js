// src/docx/packageRelationshipsRoot.ts
import { Result, TaggedError } from "better-result";
import {
  getLocalName,
  getNamespaceUri,
  parseXmlDocument
} from "./xmlParser.js";
var PACKAGE_RELATIONSHIPS_NAMESPACE_URI = "http://schemas.openxmlformats.org/package/2006/relationships";
var PACKAGE_RELATIONSHIPS_PART = "_rels/.rels";
var MalformedPackageRelationshipsErrorBase = TaggedError("MalformedPackageRelationshipsError");

class MalformedPackageRelationshipsError extends MalformedPackageRelationshipsErrorBase {
}
var packageRelationshipsRoot = (part, xml) => {
  const root = parseXmlDocument(xml);
  const namespaceUri = root === null ? undefined : getNamespaceUri(root);
  if (root !== null && getLocalName(root.name ?? "") === "Relationships" && namespaceUri === PACKAGE_RELATIONSHIPS_NAMESPACE_URI)
    return Result.ok(root);
  return Result.err(new MalformedPackageRelationshipsError({
    message: `${part} is not package relationships: its root must be a Relationships element in ${PACKAGE_RELATIONSHIPS_NAMESPACE_URI}.`,
    part,
    namespaceUri
  }));
};
export {
  MalformedPackageRelationshipsError,
  PACKAGE_RELATIONSHIPS_NAMESPACE_URI,
  PACKAGE_RELATIONSHIPS_PART,
  packageRelationshipsRoot
};
