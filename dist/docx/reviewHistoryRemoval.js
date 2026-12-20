// src/docx/reviewHistoryRemoval.ts
import { panic, Result } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import {
  getXmlSourceRange,
  parseStreamingXmlWithSourceRanges
} from "@stll/docx-core/xml";
import {
  FOLIO_XML_RESOURCE_LIMITS,
  XmlResourceLimitError
} from "@stll/docx-core/xml/limits";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { readDocxZip } from "@stll/docx-core/zip";
import { FOLIO_NAMESPACE_PREFIX } from "./reviewHistoryNamespace.js";
import { spliceXml } from "./selectiveXmlPatch.js";
import {
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  resolveAttributeNamespaceUri
} from "./xmlParser.js";
var isFolioNamespace = (uri) => uri?.startsWith(FOLIO_NAMESPACE_PREFIX) === true;
var ATTRIBUTE = /\s+(?<name>[^\s=<>/"']+)\s*=\s*(?:"[^"]*"|'[^']*')/uy;
var TAG_NAME = /<[^\s<>/"'=]+/uy;
var PREFIX_LISTS = new Set([
  "Ignorable",
  "MustUnderstand",
  "PreserveAttributes",
  "PreserveElements",
  "ProcessContent"
]);
var withoutFolioMarkup = (element, { name, source }) => {
  const value = String(element.attributes?.[name] ?? "");
  if (name === "xmlns" || name.startsWith("xmlns:"))
    return isFolioNamespace(value) ? "" : source;
  const namespace = resolveAttributeNamespaceUri(element, name);
  if (isFolioNamespace(namespace))
    return "";
  if (namespace !== NAMESPACES.mc || !PREFIX_LISTS.has(getLocalName(name)))
    return source;
  const listed = value.split(/\s+/u).filter(Boolean);
  const kept = listed.filter((entry) => !isFolioNamespace(resolveNamespaceUri(element.namespaceScope, entry.split(":", 1)[0] ?? "")));
  if (kept.length === listed.length)
    return source;
  return kept.length === 0 ? "" : ` ${name}="${escapeXmlAttribute(kept.join(" "))}"`;
};
var rewrittenStartTag = (xml, start, element) => {
  TAG_NAME.lastIndex = start;
  let newXml = TAG_NAME.exec(xml)?.[0] ?? panic("An element's source range does not open with its tag");
  let end = start + newXml.length;
  for (;; ) {
    ATTRIBUTE.lastIndex = end;
    const attribute = ATTRIBUTE.exec(xml);
    if (attribute === null)
      return { start, end, newXml };
    const [source] = attribute;
    end += source.length;
    newXml += withoutFolioMarkup(element, {
      name: attribute.groups?.["name"] ?? "",
      source
    });
  }
};
var CHARACTER_REFERENCE = /&#(?:x([\dA-Fa-f]+)|(\d+));/gu;
var spellsFolioNamespace = (xml) => xml.includes(FOLIO_NAMESPACE_PREFIX) || xml.includes("&#") && xml.replace(CHARACTER_REFERENCE, (reference, hex, decimal) => {
  const code = hex === undefined ? Number(decimal) : Number.parseInt(hex, 16);
  return code < 128 ? String.fromCharCode(code) : reference;
}).includes(FOLIO_NAMESPACE_PREFIX);
var partWithoutReviewHistory = (path, xml) => {
  if (!spellsFolioNamespace(xml))
    return Result.ok(xml);
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status === "unsupported") {
    const { refusal } = parsed;
    switch (refusal.type) {
      case "markup":
      case "malformedReference":
        return Result.ok(xml);
      case "depth": {
        const { maxDepth } = FOLIO_XML_RESOURCE_LIMITS;
        return Result.err(new XmlResourceLimitError({
          message: `${path} nests elements deeper than ${String(maxDepth)} levels, so folio cannot remove its review history. Share the package only with its review history, or reduce that part's nesting and remove the history again.`,
          limit: "depth",
          partPath: path,
          observed: maxDepth + 1,
          allowed: maxDepth
        }));
      }
      default:
        return panic("An XML refusal has no handling");
    }
  }
  const root = parsed.value.elements?.find(({ type }) => type === "element");
  if (root === undefined || isFolioNamespace(getNamespaceUri(root)))
    return Result.ok(xml);
  const splices = [];
  const pending = [root];
  for (let element = pending.pop();element; element = pending.pop()) {
    const range = getXmlSourceRange(element);
    if (range !== undefined) {
      if (isFolioNamespace(getNamespaceUri(element))) {
        splices.push({ ...range, newXml: "" });
        continue;
      }
      const tag = rewrittenStartTag(xml, range.start, element);
      if (tag.newXml !== xml.slice(tag.start, tag.end))
        splices.push(tag);
    }
    for (const child of element.elements ?? [])
      if (child.type === "element")
        pending.push(child);
  }
  if (splices.length === 0)
    return Result.ok(xml);
  return Result.ok(spliceXml(xml, splices) ?? panic("Removing review history broke a comment range"));
};
var XML_PART = /\.(?:xml|rels)$/iu;
var removeReviewHistory = async (buffer) => {
  const zip = await readDocxZip(buffer);
  let changed = false;
  for (const entry of zip.entries()) {
    if (!XML_PART.test(entry.path))
      continue;
    const xml = await entry.text();
    const rewritten = partWithoutReviewHistory(entry.path, xml);
    if (rewritten.isErr())
      throw rewritten.error;
    if (rewritten.value === xml)
      continue;
    zip.set(entry.path, rewritten.value);
    changed = true;
  }
  return changed ? (await zip.generate()).buffer : buffer;
};
export {
  removeReviewHistory
};
