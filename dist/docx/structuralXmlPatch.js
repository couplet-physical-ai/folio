// src/docx/structuralXmlPatch.ts
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  isPlainDocumentMetadataParagraph,
  parseDocumentBackground,
  parseDocumentBodyTree,
  parseFinalBodySectionProperties
} from "./documentParser.js";
import { paraIdAttribute } from "./paraIdAttribute.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import {
  spliceSupportsRootNamespaces,
  spliceXml
} from "./selectiveXmlPatch.js";
import {
  materializeReplayFragment,
  replayDestinationOf,
  replayIgnorablePrefixes
} from "./storyBlockReplay.js";
import {
  findAttributeByNamespaceUri,
  findChild,
  getAttribute,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var isWordElement = (element, name) => getLocalName(element.name) === name && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "");
var XML_TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:"[^"]*"|'[^']*'|[^'">])*>/gu;
var readBody = (xml) => {
  const root = parseXmlDocument(xml);
  if (!root || !isWordElement(root, "document"))
    return null;
  if (getNamespaceUri(root) !== NAMESPACES.w)
    return null;
  const body = getChildElements(root).find((child) => isWordElement(child, "body"));
  if (!body)
    return null;
  const children = getChildElements(body);
  const blocks = [];
  const stack = [];
  let bodyDepth = -1;
  let bodyEnd = -1;
  let start = -1;
  for (const token of xml.matchAll(XML_TOKEN)) {
    const tag = token[0];
    if (tag.startsWith("<!") || tag.startsWith("<?"))
      continue;
    const closing = tag.startsWith("</");
    const name = tag.slice(closing ? 2 : 1).split(/[\s/>]/u).at(0);
    if (!name)
      return null;
    if (closing) {
      if (stack.pop() !== name)
        return null;
      if (stack.length === bodyDepth) {
        const element = children[blocks.length];
        if (!element || start < 0)
          return null;
        blocks.push({ element, start, end: token.index + tag.length });
        start = -1;
      }
      if (name === body.name && stack.length === bodyDepth - 1)
        bodyEnd = token.index;
      continue;
    }
    if (name === body.name && stack.length === 1)
      bodyDepth = 2;
    if (stack.length === bodyDepth) {
      if (children[blocks.length]?.name !== name)
        return null;
      start = token.index;
      if (tag.endsWith("/>")) {
        const element = children[blocks.length];
        if (!element)
          return null;
        blocks.push({ element, start, end: token.index + tag.length });
        start = -1;
      }
    }
    if (!tag.endsWith("/>"))
      stack.push(name);
  }
  if (stack.length > 0 || blocks.length !== children.length || bodyEnd < 0)
    return null;
  return { root, body, blocks, bodyEnd };
};
function* descendants(element) {
  yield element;
  for (const child of getChildElements(element))
    yield* descendants(child);
}
var RANGE_MARKERS = new Set([
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference",
  "bookmarkStart",
  "bookmarkEnd",
  "permStart",
  "permEnd",
  "fldChar",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var BODY_MARKERS = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var DEPENDENT_ELEMENTS = new Set([
  "sectPr",
  "footnoteReference",
  "endnoteReference",
  "drawing",
  "pict",
  "object"
]);
var paragraphIsSafe = (element, touched) => {
  for (const child of descendants(element)) {
    if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""))
      continue;
    const name = getLocalName(child.name);
    if (touched && DEPENDENT_ELEMENTS.has(name))
      return false;
  }
  return true;
};
var paragraphIds = (root) => {
  const ids = new Set;
  for (const element of descendants(root)) {
    if (!isWordElement(element, "p"))
      continue;
    const id = paraIdAttribute(element);
    if (!id || !/^[0-9a-f]{8}$/iu.test(id) || /^0+$/u.test(id) || ids.has(id.toUpperCase())) {
      return null;
    }
    ids.add(id.toUpperCase());
  }
  return ids;
};
var indexBlocks = (blocks) => {
  let barrier = 0;
  const indexed = new Map;
  for (const block of blocks) {
    const key = isWordElement(block.element, "p") ? `p:${paraIdAttribute(block.element)?.toUpperCase()}` : `barrier:${barrier++}`;
    indexed.set(key, block);
  }
  return indexed;
};
var barrierOf = (key) => key.startsWith("barrier:") ? Number(key.slice("barrier:".length)) : -1;
var markerAttribute = (element, name) => {
  const value = findAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, name)?.value ?? getAttribute(element, "w", name);
  if (value === null)
    return "";
  const trimmed = value.trim();
  return /^-?\d+$/u.test(trimmed) ? String(Number(trimmed)) : value;
};
var rangeMarker = (element) => {
  const kind = getLocalName(element.name);
  if (kind === "fldChar")
    return `fldChar:${markerAttribute(element, "fldCharType")}`;
  const name = markerAttribute(element, "name");
  const id = markerAttribute(element, "id");
  return name === "" ? `${kind}:${id}` : `${kind}:${id}:${name}`;
};
var rangeMarkers = (blocks) => [...indexBlocks(blocks)].map(([key, { element }]) => {
  const markers = [key];
  for (const child of descendants(element))
    if (WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? "") && RANGE_MARKERS.has(getLocalName(child.name)))
      markers.push(rangeMarker(child));
  return markers;
});
var CAPTURE_KEYS = new Set([
  "sourceXml",
  "gridSourceXml"
]);
var withoutCaptures = (value) => {
  if (Array.isArray(value))
    return value.map(withoutCaptures);
  if (typeof value !== "object" || value === null)
    return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !CAPTURE_KEYS.has(key)).map(([key, field]) => [key, withoutCaptures(field)]));
};
var decline = (reason) => ({ type: "declined", reason });
var isBodyMarker = (element) => WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "") && BODY_MARKERS.has(getLocalName(element.name));
var MC_NAMESPACES = new Set([NAMESPACES.mc]);
var coversEmptySource = ({
  source,
  current,
  paragraphCount
}) => {
  const beforeSection = source.blocks.at(0)?.element;
  const afterSection = current.blocks.at(-1)?.element;
  if (paragraphCount < 1 || source.blocks.length !== 1 || current.blocks.length !== paragraphCount + 1 || beforeSection === undefined || afterSection === undefined || !isWordElement(beforeSection, "sectPr") || !isWordElement(afterSection, "sectPr") || getNamespaceUri(source.body) !== NAMESPACES.w || getNamespaceUri(current.body) !== NAMESPACES.w || getChildElements(source.root).length !== 1 || getChildElements(current.root).length !== 1 || current.blocks.slice(0, -1).some(({ element }) => !isWordElement(element, "p")) || current.body.elements?.some((node) => node.type === "text" && String(node.text ?? "").trim() !== ""))
    return false;
  for (let scope = source.body.namespaceScope;scope; scope = scope.parent)
    for (const [prefix, uri] of scope.bindings)
      if (resolveNamespaceUri(current.body.namespaceScope, prefix) !== uri)
        return false;
  const ignorable = (root) => replayIgnorablePrefixes(getAttributeByNamespaceUri(root, MC_NAMESPACES, "Ignorable") ?? "");
  const generated = ignorable(current.root);
  return ignorable(source.root).every((prefix, index) => prefix === generated[index]);
};
var parseBodyModel = (root) => parseDocumentBodyTree({
  doc: { elements: [root] },
  styles: null,
  theme: null,
  numbering: null,
  rels: null,
  media: null,
  previews: standalonePreviewLedger()
});
var buildStructuralDocumentPatch = ({
  originalXml,
  serializedXml,
  changedIds,
  fragmentValidation,
  emptySourceParagraphCount
}) => {
  const source = readBody(originalXml);
  const current = readBody(serializedXml);
  if (!source || !current)
    return decline("structuralUnreadableBody");
  const allSourceIds = paragraphIds(source.root);
  const allCurrentIds = paragraphIds(current.root);
  if (!allSourceIds || !allCurrentIds)
    return decline("structuralParagraphIds");
  const changed = new Set([...changedIds].map((id) => id.toUpperCase()));
  let plainBody = findChild(source.root, "w", "body") === source.body && findChild(current.root, "w", "body") === current.body;
  for (const { element } of [...source.blocks, ...current.blocks]) {
    if (isWordElement(element, "p")) {
      const id = paraIdAttribute(element)?.toUpperCase();
      if (!id)
        return decline("structuralParagraphIds");
      if (plainBody && isPlainDocumentMetadataParagraph(element))
        continue;
      plainBody = false;
      const touched = changed.has(id) || !allSourceIds.has(id) || !allCurrentIds.has(id);
      if (!paragraphIsSafe(element, touched))
        return decline("structuralDependentContent");
    } else if (!isWordElement(element, "sectPr")) {
      plainBody = false;
      if (!isWordElement(element, "tbl") && !isBodyMarker(element))
        return decline("structuralBodyBlock");
    }
  }
  if (emptySourceParagraphCount !== undefined && (!plainBody || allSourceIds.size !== 0 || allCurrentIds.size !== emptySourceParagraphCount || !coversEmptySource({
    source,
    current,
    paragraphCount: emptySourceParagraphCount
  })))
    return decline("structuralBodyBlock");
  const barrierNames = (blocks) => blocks.filter(({ element }) => !isWordElement(element, "p")).map(({ element }) => getLocalName(element.name));
  if (canonicalJson(barrierNames(source.blocks)) !== canonicalJson(barrierNames(current.blocks)))
    return decline("structuralBarrierChanged");
  const barrierBody = ({
    root,
    body
  }) => plainBody ? {
    content: [],
    finalSectionProperties: parseFinalBodySectionProperties(body),
    background: parseDocumentBackground(root, undefined)
  } : parseBodyModel(root);
  const sourceBody = barrierBody(source);
  const currentBody = barrierBody(current);
  const barriers = (body) => body.content.filter((block) => block.type !== "paragraph");
  const sourceBarriers = barriers(sourceBody);
  const currentBarriers = barriers(currentBody);
  if (sourceBarriers.length !== currentBarriers.length || canonicalJson({
    finalSectionProperties: sourceBody.finalSectionProperties,
    background: sourceBody.background
  }) !== canonicalJson({
    finalSectionProperties: currentBody.finalSectionProperties,
    background: currentBody.background
  }))
    return decline("structuralBarrierChanged");
  const changedTables = new Set;
  for (const [index, block] of sourceBarriers.entries()) {
    const next = currentBarriers[index];
    if (canonicalJson(withoutCaptures(block)) === canonicalJson(withoutCaptures(next)))
      continue;
    if (block.type !== "table" || next?.type !== "table")
      return decline("structuralBarrierChanged");
    changedTables.add(index);
  }
  const before = indexBlocks(source.blocks);
  const after = indexBlocks(current.blocks);
  const survivingBefore = [...before.keys()].filter((key) => after.has(key));
  const survivingAfter = [...after.keys()].filter((key) => before.has(key));
  if (canonicalJson(survivingBefore) !== canonicalJson(survivingAfter))
    return decline("structuralReorder");
  const destination = replayDestinationOf(source.root, source.body);
  const fragmentFor = (block) => materializeReplayFragment({
    xml: serializedXml.slice(block.start, block.end),
    element: block.element,
    sourceNamespace: getNamespaceUri(source.root) ?? "",
    generatedRoot: current.root,
    validation: fragmentValidation,
    destination
  });
  const splices = [];
  for (const [key, block] of before) {
    if (!after.has(key))
      splices.push({ start: block.start, end: block.end, newXml: "" });
  }
  let pending = [];
  for (const [key, block] of after) {
    const original = before.get(key);
    if (!original) {
      const id = paraIdAttribute(block.element)?.toUpperCase();
      if (!id || allSourceIds.has(id))
        return decline("structuralReorder");
      const fragment = fragmentFor(block);
      if (fragment === null)
        return decline("structuralFragment");
      pending.push(fragment);
      continue;
    }
    const id = paraIdAttribute(block.element)?.toUpperCase();
    const replacement = id !== undefined && changed.has(id) || changedTables.has(barrierOf(key)) ? fragmentFor(block) : originalXml.slice(original.start, original.end);
    if (replacement === null)
      return decline("structuralFragment");
    if (pending.length > 0 || replacement !== originalXml.slice(original.start, original.end)) {
      splices.push({
        start: original.start,
        end: original.end,
        newXml: pending.join("") + replacement
      });
    }
    pending = [];
  }
  if (pending.length > 0)
    splices.push({
      start: source.bodyEnd,
      end: source.bodyEnd,
      newXml: pending.join("")
    });
  if (!spliceSupportsRootNamespaces({
    originalXml,
    serializedXml,
    fragments: splices.map(({ newXml }) => newXml).filter(Boolean),
    originalRoot: source.root,
    serializedRoot: current.root
  }))
    return decline("structuralFragment");
  const patched = spliceXml(originalXml, splices);
  if (patched === null)
    return decline("structuralSpliceRefused");
  const spliced = readBody(patched);
  if (!spliced)
    return decline("structuralSpliceRefused");
  if (canonicalJson(rangeMarkers(spliced.blocks)) !== canonicalJson(rangeMarkers(current.blocks)))
    return decline("structuralRangeSplit");
  return { type: "patched", xml: patched };
};
export {
  buildStructuralDocumentPatch
};
