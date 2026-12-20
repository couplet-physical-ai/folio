// src/docx/ensureParaIds.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import {
  getXmlSourceRange,
  malformedXmlReferenceError,
  parseStreamingXmlWithSourceRanges,
  repairMissingDrawingNamespace,
  scanStreamingXmlElements
} from "@stll/docx-core/xml";
import { FOLIO_XML_RESOURCE_LIMITS } from "@stll/docx-core/xml/limits";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { readDocxZip } from "@stll/docx-core/zip";
import { deterministicHexId, isValidHexId } from "../utils/hexId.js";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
import {
  PACKAGE_RELATIONSHIPS_PART,
  packageRelationshipsRoot
} from "./packageRelationshipsRoot.js";
import { spliceXml } from "./selectiveXmlPatch.js";
import { loadDocxArchive } from "./server/boundedArchive.js";
import {
  getAttribute,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  parseXmlDocument,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var EnsureParaIdsErrorBase = TaggedError("EnsureParaIdsError");
var ENSURE_PARA_IDS_REASONS = {
  NORMALIZATION_FAILED: "normalization-failed",
  NAMESPACE_INVALID: "namespace-invalid",
  SIGNED_PACKAGE: "signed-package"
};

class EnsureParaIdsError extends EnsureParaIdsErrorBase {
}
var W14_NAMESPACE_URI = "http://schemas.microsoft.com/office/word/2010/wordml";
var MC_NAMESPACE_URI = "http://schemas.openxmlformats.org/markup-compatibility/2006";
var MC_IGNORABLE_W14 = "w14";
var DIGITAL_SIGNATURE_PART_PREFIX = "_xmlsignatures/";
var RESERVED_ZERO_ID_PATTERN = /^0*$/u;
var PACKAGE_RELATIONSHIP_URI = "http://schemas.openxmlformats.org/package/2006/relationships";
var STORY_RELATIONSHIP_TYPES = [
  "header",
  "footer",
  "footnotes",
  "endnotes"
];
var TARGET_PART_PATTERNS = [
  /^word\/header\d*\.xml$/u,
  /^word\/footer\d*\.xml$/u,
  /^word\/footnotes\.xml$/u,
  /^word\/endnotes\.xml$/u
];
var ANY_PARA_ID_PATTERN = /\s[^\s=<>/"':]+:paraId\s*=\s*(?<quote>["'])(?<id>[\s\S]*?)\k<quote>/gu;
var applySplices = (xml, edits, partPath) => {
  const patched = spliceXml(xml, edits.map(({ start, end, text }) => ({ start, end, newXml: text })));
  if (patched === null) {
    throw createEnsureParaIdsError(`Stamping paragraph ids into ${partPath} broke a comment range`);
  }
  return patched;
};
var createEnsureParaIdsError = (message, cause) => new EnsureParaIdsError({
  reason: ENSURE_PARA_IDS_REASONS.NORMALIZATION_FAILED,
  message,
  ...cause === undefined ? {} : { cause }
});
var BUILT_IN_ENTITIES = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  quot: '"'
};
var ATTRIBUTE_REFERENCE = /&(?:#x([0-9A-Fa-f]+)|#([0-9]+)|([A-Za-z]+));/gu;
var decodedAttributeValue = (raw) => raw.replaceAll(ATTRIBUTE_REFERENCE, (reference, hexadecimal, decimal, name) => {
  if (name !== undefined)
    return BUILT_IN_ENTITIES[name] ?? reference;
  const codePoint = hexadecimal === undefined ? Number.parseInt(decimal ?? "", 10) : Number.parseInt(hexadecimal, 16);
  return codePoint <= 1114111 ? String.fromCodePoint(codePoint) : reference;
});
var collectExistingParaIds = (xml, into) => {
  for (const match of xml.matchAll(ANY_PARA_ID_PATTERN)) {
    const id = decodedAttributeValue(match.groups["id"]);
    if (id.length > 0) {
      into.add(id.toUpperCase());
    }
  }
};
var scanPartSpelling = (xml, partPath) => {
  let root;
  let rootNameEnd = 0;
  let ignorable;
  const paragraphs = [];
  const mintElements = CELL_OPEN.test(xml) ? undefined : [];
  const fallbacks = new WeakSet;
  const alternateContents = new WeakMap;
  const bindings = new Map;
  const unboundPrefix = () => new EnsureParaIdsError({
    reason: ENSURE_PARA_IDS_REASONS.NAMESPACE_INVALID,
    message: `Undeclared namespace prefix in ${partPath}`
  });
  const scanned = scanStreamingXmlElements(xml, ({
    element,
    attributeValueSpans: spans,
    nameEnd,
    parent,
    trackSourceRange
  }) => {
    const elementName = element.name ?? "";
    if (elementName.includes(":") && getNamespaceUri(element) === undefined)
      throw unboundPrefix();
    const localElementName = getLocalName(elementName);
    const paragraph = isWordprocessingElement(element, "p");
    const inFallback = parent !== undefined && fallbacks.has(parent) || localElementName === "Fallback" && getNamespaceUri(element) === MC_NAMESPACE_URI;
    if (inFallback)
      fallbacks.add(element);
    const alternateContent = localElementName === "AlternateContent" && getNamespaceUri(element) === MC_NAMESPACE_URI ? element : parent && alternateContents.get(parent);
    if (alternateContent)
      alternateContents.set(element, alternateContent);
    let paraId;
    let textId;
    let declarations;
    for (const [name, span] of spans) {
      if (name === "xmlns" || name.startsWith("xmlns:")) {
        const prefix = name === "xmlns" ? "" : name.slice(6);
        let uris = bindings.get(prefix);
        if (uris === undefined) {
          uris = new Set;
          bindings.set(prefix, uris);
        }
        const uri = element.attributes?.[name] ?? panic("A namespace declaration span has no attribute value");
        uris.add(String(uri));
        if (paragraph) {
          declarations ??= { end: 0, prefixes: new Set };
          declarations.end = Math.max(declarations.end, span.end + 1);
          declarations.prefixes.add(prefix);
        }
        continue;
      }
      const namespace = resolveAttributeNamespaceUri(element, name);
      if (namespace === undefined && name.includes(":"))
        throw unboundPrefix();
      if (!paragraph && parent !== undefined)
        continue;
      const localName = getLocalName(name);
      const value = String(element.attributes?.[name] ?? "");
      if (parent === undefined && namespace === MC_NAMESPACE_URI && localName === "Ignorable")
        ignorable = { ...span, value };
      if (namespace !== W14_NAMESPACE_URI && !WORDPROCESSINGML_NAMESPACE_URIS.has(namespace ?? ""))
        continue;
      if (localName === "paraId") {
        if (paraId === undefined || namespace === W14_NAMESPACE_URI)
          paraId = { ...span, value };
      }
      if (localName === "textId")
        textId = { ...span, value };
    }
    if (parent === undefined) {
      if (root !== undefined)
        throw createEnsureParaIdsError(`Multiple roots in ${partPath}`);
      root = element;
      rootNameEnd = nameEnd;
    }
    if (paragraph) {
      if (mintElements && !inFallback) {
        trackSourceRange();
        mintElements.push(element);
      }
      paragraphs.push({
        nameEnd,
        declarations,
        inFallback,
        alternateContent,
        paraId,
        textId
      });
    }
  });
  const malformedPart = () => createEnsureParaIdsError(`Malformed XML in ${partPath}`);
  if (scanned.status === "unsupported") {
    const { refusal } = scanned;
    switch (refusal.type) {
      case "markup":
        throw malformedPart();
      case "depth":
        throw createEnsureParaIdsError(`${partPath} nests elements deeper than ${String(FOLIO_XML_RESOURCE_LIMITS.maxDepth)} levels`);
      case "malformedReference": {
        const malformed = malformedXmlReferenceError(partPath, xml);
        throw malformed === null ? malformedPart() : createEnsureParaIdsError(malformed.message, malformed);
      }
      default:
        return panic("An XML refusal has no handling");
    }
  }
  if (root === undefined)
    throw malformedPart();
  const rootElement = root;
  const prefixFor = (uri, preferred) => {
    for (const [prefix, boundUri] of rootElement.namespaceScope?.bindings ?? []) {
      if (prefix === "" || boundUri !== uri)
        continue;
      if (uri !== W14_NAMESPACE_URI || bindings.get(prefix)?.size === 1)
        return prefix;
    }
    let candidate = preferred;
    for (let suffix = 1;bindings.has(candidate); suffix += 1)
      candidate = `${preferred}_${suffix}`;
    return candidate;
  };
  return {
    xml,
    root,
    rootNameEnd,
    ignorable,
    paragraphs,
    mintElements,
    w14Prefix: prefixFor(W14_NAMESPACE_URI, MC_IGNORABLE_W14),
    mcPrefix: prefixFor(MC_NAMESPACE_URI, "mc")
  };
};
var isWordprocessingElement = (element, localName) => getLocalName(element.name ?? "") === localName && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "");
var lastFlowBlock = (children) => {
  for (let index = children.length - 1;index >= 0; index -= 1) {
    const child = children[index];
    if (child === undefined)
      continue;
    if (isWordprocessingElement(child, "p"))
      return "paragraph";
    if (isWordprocessingElement(child, "tbl"))
      return "table";
    if (isWordprocessingElement(child, "sdt")) {
      const content = getChildElements(child).find((element) => isWordprocessingElement(element, "sdtContent"));
      const nested = content && lastFlowBlock(getChildElements(content));
      if (nested !== undefined)
        return nested;
    }
    if (isWordprocessingElement(child, "customXml")) {
      const nested = lastFlowBlock(getChildElements(child));
      if (nested !== undefined)
        return nested;
    }
  }
  return;
};
var storyParagraphSlots = (root) => {
  const slots = [];
  const visit = (element) => {
    if (getLocalName(element.name ?? "") === "Fallback" && getNamespaceUri(element) === MC_NAMESPACE_URI)
      return;
    if (isWordprocessingElement(element, "p"))
      slots.push({ type: "paragraph", element });
    const children = getChildElements(element);
    for (const child of children)
      visit(child);
    if (isWordprocessingElement(element, "tc") && lastFlowBlock(children) !== "paragraph")
      slots.push({ type: "impliedCellParagraph", cell: element });
  };
  visit(root);
  return slots;
};
var PREFIX = String.raw`(?:[^\s<>/:="'!?]+:)?`;
var CELL_OPEN = new RegExp(String.raw`<${PREFIX}tc[\s/>]`, "u");
var SELF_CLOSING_CELL = new RegExp(String.raw`<${PREFIX}tc(?:\s(?:"[^"]*"|'[^']*'|[^'">])*)?\/>`, "u");
var CELL_CLOSE = new RegExp(String.raw`<\/(${PREFIX})tc\s*>`, "gu");
var escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
var cellsVisiblyEndInParagraphs = (xml) => {
  if (SELF_CLOSING_CELL.test(xml))
    return false;
  const declared = new Map;
  for (const match of xml.matchAll(CELL_CLOSE)) {
    const prefix = match[1] ?? "";
    let end = match.index;
    while (end > 0 && /\s/u.test(xml[end - 1] ?? ""))
      end -= 1;
    if (!xml.endsWith(`</${prefix}p>`, end))
      return false;
    let once = declared.get(prefix);
    if (once === undefined) {
      const name = prefix === "" ? "xmlns" : `xmlns:${prefix.slice(0, -1)}`;
      const declarations = xml.match(new RegExp(String.raw`[\s<]${escapeRegExp(name)}\s*=`, "gu"));
      once = (declarations?.length ?? 0) <= 1;
      declared.set(prefix, once);
    }
    if (!once)
      return false;
  }
  return true;
};
var withImpliedCellParagraphs = (xml) => {
  if (!CELL_OPEN.test(xml))
    return xml;
  if (cellsVisiblyEndInParagraphs(xml))
    return xml;
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status !== "parsed")
    return xml;
  const edits = [];
  for (const slot of storyParagraphSlots(parsed.value)) {
    if (slot.type !== "impliedCellParagraph")
      continue;
    const { cell } = slot;
    const range = getXmlSourceRange(cell);
    const name = cell.name ?? "";
    const separator = name.indexOf(":");
    const paragraph = `<${separator < 0 ? "" : name.slice(0, separator + 1)}p/>`;
    if (range !== undefined && xml.slice(range.end - 2, range.end) === "/>")
      edits.push({
        start: range.start,
        end: range.end,
        text: `${xml.slice(range.start, range.end - 2).trimEnd()}>${paragraph}</${name}>`
      });
    else if (range !== undefined) {
      const close = xml.lastIndexOf("</", range.end - 1);
      if (close > range.start)
        edits.push({ start: close, end: close, text: paragraph });
    }
  }
  if (edits.length === 0)
    return xml;
  return spliceXml(xml, edits.map(({ start, end, text }) => ({ start, end, newXml: text }))) ?? xml;
};
var partSpelling = (xml, partPath) => {
  const scanned = Result.try({
    try: () => scanPartSpelling(xml, partPath),
    catch: (cause) => cause
  });
  if (scanned.isOk())
    return scanned.value;
  const error = scanned.error;
  if (error instanceof EnsureParaIdsError && error.reason === ENSURE_PARA_IDS_REASONS.NAMESPACE_INVALID) {
    const repaired = repairMissingDrawingNamespace(xml);
    if (repaired !== xml)
      return scanPartSpelling(repaired, partPath);
  }
  throw error;
};
var collectFallbackParaIds = (spelling, into) => {
  const choiceIds = new Map;
  for (const { inFallback, alternateContent, paraId } of spelling.paragraphs) {
    if (inFallback || !alternateContent || !paraId?.value)
      continue;
    let ids = choiceIds.get(alternateContent);
    if (ids === undefined) {
      ids = new Set;
      choiceIds.set(alternateContent, ids);
    }
    ids.add(paraId.value.toUpperCase());
  }
  for (const { inFallback, alternateContent, paraId } of spelling.paragraphs) {
    if (!inFallback || !paraId?.value)
      continue;
    const id = paraId.value.toUpperCase();
    if (alternateContent && choiceIds.get(alternateContent)?.has(id))
      continue;
    into.add(id);
  }
};
var paragraphMintKeys = (xml) => {
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status !== "parsed")
    return;
  const paragraphs = [];
  for (const slot of storyParagraphSlots(parsed.value)) {
    if (slot.type !== "paragraph")
      return;
    paragraphs.push(slot.element);
  }
  return mintKeysFromElements(xml, paragraphs);
};
var mintKeysFromElements = (xml, paragraphs) => {
  const repeats = new Map;
  const keys = [];
  for (const paragraph of paragraphs) {
    const range = getXmlSourceRange(paragraph);
    if (range === undefined)
      return;
    const markup = xml.slice(range.start, range.end);
    const repeat = repeats.get(markup) ?? 0;
    repeats.set(markup, repeat + 1);
    keys.push(`${repeat}:${markup}`);
  }
  return keys;
};
var mintParaId = (context, partPath, ordinal, keys) => {
  const key = keys?.[ordinal - 1] ?? String(ordinal);
  const seed = `${partPath}:${key}`;
  let id = deterministicHexId(seed);
  for (let salt = 1;context.taken.has(id); salt += 1) {
    id = deterministicHexId(`${seed}:${salt}`);
  }
  context.taken.add(id);
  return id;
};
var scanPart = ({
  partPath,
  spelling,
  context,
  seen
}) => {
  const edits = [];
  const minted = [];
  const unnamed = new Map;
  const w14 = spelling.w14Prefix;
  let keys = null;
  const mint = (ordinal) => {
    if (keys === null) {
      keys = spelling.mintElements ? mintKeysFromElements(spelling.xml, spelling.mintElements) : paragraphMintKeys(spelling.xml);
    }
    return mintParaId(context, partPath, ordinal, keys);
  };
  let assigned = 0;
  let deduplicated = 0;
  let ordinal = 0;
  for (const {
    nameEnd,
    declarations,
    inFallback,
    paraId,
    textId
  } of spelling.paragraphs) {
    if (inFallback) {
      continue;
    }
    ordinal += 1;
    const at = declarations?.end ?? nameEnd;
    const binding = declarations !== undefined && !declarations.prefixes.has(w14) ? ` xmlns:${w14}="${W14_NAMESPACE_URI}"` : "";
    if (paraId === undefined) {
      const id = mint(ordinal);
      if (textId !== undefined) {
        edits.push({
          start: at,
          end: at,
          text: `${binding} ${w14}:paraId="${id}"`
        });
        edits.push({ start: textId.start, end: textId.end, text: id });
      } else {
        edits.push({
          start: at,
          end: at,
          text: `${binding} ${w14}:paraId="${id}" ${w14}:textId="${id}"`
        });
      }
      assigned += 1;
      minted.push(id);
      unnamed.set(ordinal, id);
      seen.add(id);
      continue;
    }
    const value = paraId.value.toUpperCase();
    const unassigned = !isValidHexId(value) || RESERVED_ZERO_ID_PATTERN.test(value);
    if (!unassigned && !seen.has(value)) {
      seen.add(value);
      continue;
    }
    const id = mint(ordinal);
    edits.push({ start: paraId.start, end: paraId.end, text: id });
    if (textId !== undefined) {
      edits.push({ start: textId.start, end: textId.end, text: id });
    } else {
      edits.push({
        start: nameEnd,
        end: nameEnd,
        text: ` ${w14}:textId="${id}"`
      });
    }
    if (unassigned) {
      assigned += 1;
      unnamed.set(ordinal, id);
    } else {
      deduplicated += 1;
    }
    minted.push(id);
    seen.add(id);
  }
  return {
    edits,
    minted,
    unnamed,
    paragraphs: ordinal,
    assigned,
    deduplicated
  };
};
var ensureRootNamespaces = ({
  root,
  rootNameEnd,
  ignorable,
  w14Prefix,
  mcPrefix
}) => {
  const edits = [];
  const declarations = [];
  if (resolveNamespaceUri(root.namespaceScope, mcPrefix) !== MC_NAMESPACE_URI)
    declarations.push(` xmlns:${mcPrefix}="${MC_NAMESPACE_URI}"`);
  if (resolveNamespaceUri(root.namespaceScope, w14Prefix) !== W14_NAMESPACE_URI)
    declarations.push(` xmlns:${w14Prefix}="${W14_NAMESPACE_URI}"`);
  if (ignorable !== undefined) {
    const tokens = ignorable.value.split(/\s+/u).filter((token) => token.length > 0);
    if (!tokens.includes(w14Prefix))
      edits.push({
        start: ignorable.end,
        end: ignorable.end,
        text: tokens.length === 0 ? w14Prefix : ` ${w14Prefix}`
      });
  } else {
    declarations.push(` ${mcPrefix}:Ignorable="${w14Prefix}"`);
  }
  if (declarations.length > 0)
    edits.push({
      start: rootNameEnd,
      end: rootNameEnd,
      text: declarations.join("")
    });
  return edits;
};
var mainDocumentPart = ({
  rels,
  relsPath,
  entries
}) => {
  const parsed = packageRelationshipsRoot(relsPath, rels);
  if (parsed.isErr())
    throw parsed.error;
  const root = parsed.value;
  const documents = getChildElements(root).filter((element) => {
    if (getLocalName(element.name ?? "") !== "Relationship" || getNamespaceUri(element) !== PACKAGE_RELATIONSHIP_URI)
      return false;
    const type = getAttribute(element, null, "Type");
    return [...OFFICE_RELATIONSHIP_NAMESPACE_URIS].some((uri) => type === `${uri}/officeDocument`);
  });
  const document = documents.at(0);
  if (documents.length !== 1 || document === undefined || getAttribute(document, null, "TargetMode") === "External")
    throw createEnsureParaIdsError("Package must have one internal officeDocument relationship");
  const target = getAttribute(document, null, "Target");
  const partPath = target === null ? undefined : resolvePackageRelationshipTarget(target, "_rels/.rels");
  if (partPath === undefined)
    throw createEnsureParaIdsError("Invalid officeDocument target");
  const name = entries.find((entry) => entry.toLowerCase() === partPath);
  if (name === undefined)
    throw createEnsureParaIdsError("officeDocument part not found");
  return name;
};
var relationshipsPathFor = (partName) => {
  const slash = partName.lastIndexOf("/");
  return `${partName.slice(0, slash + 1)}_rels/${partName.slice(slash + 1)}.rels`;
};
var relatedStoryParts = (rels, relsPath, entries) => {
  const parts = new Set;
  const root = rels === null ? null : parseXmlDocument(rels);
  if (root === null || getLocalName(root.name ?? "") !== "Relationships" || getNamespaceUri(root) !== PACKAGE_RELATIONSHIP_URI)
    return parts;
  const storyTypes = new Set;
  for (const uri of OFFICE_RELATIONSHIP_NAMESPACE_URIS)
    for (const type of STORY_RELATIONSHIP_TYPES)
      storyTypes.add(`${uri}/${type}`);
  for (const element of getChildElements(root)) {
    if (getLocalName(element.name ?? "") !== "Relationship" || getNamespaceUri(element) !== PACKAGE_RELATIONSHIP_URI || !storyTypes.has(getAttribute(element, null, "Type") ?? "") || getAttribute(element, null, "TargetMode") === "External")
      continue;
    const target = getAttribute(element, null, "Target");
    const partPath = target === null ? undefined : resolvePackageRelationshipTarget(target, relsPath);
    const name = partPath === undefined ? undefined : entries.find((entry) => entry.toLowerCase() === partPath);
    if (name !== undefined)
      parts.add(name);
  }
  return parts;
};
var matchesTargetPattern = (path) => TARGET_PART_PATTERNS.some((pattern) => pattern.test(path.toLowerCase()));
var toUint8Array = (docx) => docx instanceof Uint8Array ? docx : new Uint8Array(docx);
var isDigitallySignedPackage = (entries) => entries.some((path) => path.toLowerCase().startsWith(DIGITAL_SIGNATURE_PART_PREFIX));
var packageStoryParts = ({
  documentPartName,
  documentRels,
  entries
}) => {
  const storyParts = relatedStoryParts(documentRels, relationshipsPathFor(documentPartName), entries);
  return {
    storyParts,
    isTargetPart: (name) => name !== documentPartName && (storyParts.has(name) || matchesTargetPattern(name))
  };
};
var scanPackageParaIds = ({
  partTexts,
  documentPartName,
  isTargetPart
}) => {
  const taken = new Set;
  for (const text of partTexts.values()) {
    collectExistingParaIds(text, taken);
  }
  if (!partTexts.has(documentPartName))
    throw createEnsureParaIdsError("officeDocument part is unreadable");
  const context = { taken };
  const targetParts = [
    documentPartName,
    ...[...partTexts.keys()].filter((name) => isTargetPart(name)).sort((a, b) => a.localeCompare(b))
  ];
  const spellings = new Map;
  const seen = new Set;
  for (const [partPath, xml] of partTexts) {
    if (partPath === documentPartName || isTargetPart(partPath)) {
      const spelling = partSpelling(withImpliedCellParagraphs(xml), partPath);
      spellings.set(partPath, spelling);
      collectFallbackParaIds(spelling, seen);
    } else {
      collectExistingParaIds(xml, seen);
    }
  }
  const parts = new Map;
  for (const partPath of targetParts) {
    const spelling = spellings.get(partPath);
    parts.set(partPath, {
      spelling,
      scan: scanPart({ partPath, spelling, context, seen })
    });
  }
  return parts;
};
var assignPackageParaIds = (options) => {
  const assigned = new Map;
  for (const [partPath, { scan }] of scanPackageParaIds(options))
    assigned.set(partPath, {
      byOrdinal: scan.unnamed,
      paragraphs: scan.paragraphs
    });
  return assigned;
};
var packageParaIdUpdates = (partTexts, parts) => {
  const updates = new Map;
  const mintedParaIds = [];
  let assigned = 0;
  let deduplicated = 0;
  for (const [partPath, { spelling, scan }] of parts) {
    if (scan.edits.length === 0) {
      if (spelling.xml !== partTexts.get(partPath))
        updates.set(partPath, spelling.xml);
      continue;
    }
    assigned += scan.assigned;
    deduplicated += scan.deduplicated;
    for (const id of scan.minted) {
      mintedParaIds.push(id);
    }
    updates.set(partPath, applySplices(spelling.xml, [...scan.edits, ...ensureRootNamespaces(spelling)], partPath));
  }
  return { updates, mintedParaIds, assigned, deduplicated };
};
var planPackageParaIdsInternal = async (docx) => {
  const archive = await loadDocxArchive(docx);
  return planParaIdsReading({
    entries: archive.entries,
    read: (name) => archive.readEntryString(name)
  });
};
var planParaIdsReading = async ({
  entries,
  read
}) => {
  const relsPath = entries.find((name) => name.toLowerCase() === PACKAGE_RELATIONSHIPS_PART);
  const rels = relsPath === undefined ? null : await read(relsPath);
  if (rels === null)
    throw createEnsureParaIdsError("Package relationships not found");
  const documentPartName = mainDocumentPart({
    rels,
    relsPath: relsPath ?? PACKAGE_RELATIONSHIPS_PART,
    entries
  });
  const documentRelsPath = relationshipsPathFor(documentPartName);
  const documentRelsName = entries.find((name) => name.toLowerCase() === documentRelsPath.toLowerCase());
  const { storyParts, isTargetPart } = packageStoryParts({
    documentPartName,
    documentRels: documentRelsName === undefined ? null : await read(documentRelsName),
    entries
  });
  const xmlPartNames = entries.filter((name) => name.toLowerCase().endsWith(".xml") || name === documentPartName || storyParts.has(name));
  const partTexts = new Map;
  for (const name of xmlPartNames) {
    const text = await read(name);
    if (text !== null) {
      partTexts.set(name, text);
    }
  }
  return {
    entries,
    partTexts,
    ...packageParaIdUpdates(partTexts, scanPackageParaIds({ partTexts, documentPartName, isTargetPart }))
  };
};
var withEnsureParaIdsErrors = async (normalize) => {
  try {
    return await normalize();
  } catch (error) {
    if (error instanceof EnsureParaIdsError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw createEnsureParaIdsError(`Failed to normalize paragraph IDs: ${message}`, error);
  }
};
var planPackageParaIds = (docx) => withEnsureParaIdsErrors(() => planPackageParaIdsInternal(docx));
var signedPackageMutationError = () => new EnsureParaIdsError({
  reason: ENSURE_PARA_IDS_REASONS.SIGNED_PACKAGE,
  message: "Refusing to normalize a digitally signed package because rewriting OOXML invalidates its signatures. Warn the user and pass allowSignedPackageMutation only if invalidation is acceptable."
});
var writePackageParts = async (docx, updates) => {
  const zip = await readDocxZip(docx);
  for (const [partPath, content] of updates) {
    const sourceEntry = zip.entry(partPath);
    if (sourceEntry === undefined) {
      throw createEnsureParaIdsError(`Package part disappeared during normalization: ${partPath}`);
    }
    zip.set(partPath, content, { modified: sourceEntry.modified });
  }
  return await zip.generate({ level: 6 });
};
var writePackagePartsWithOriginals = async (docx, updates) => {
  const zip = await readDocxZip(docx);
  const standardMainDocumentPath = zip.entry("word/document.xml") !== undefined;
  const originalParts = new Map;
  for (const [partPath, content] of updates) {
    const sourceEntry = zip.entry(partPath);
    if (sourceEntry === undefined) {
      throw createEnsureParaIdsError(`Package part disappeared during normalization: ${partPath}`);
    }
    if (standardMainDocumentPath) {
      originalParts.set(partPath, await sourceEntry.bytes());
    }
    zip.set(partPath, content, { modified: sourceEntry.modified });
  }
  return {
    docx: await zip.generate({ level: 6 }),
    originalParts,
    standardMainDocumentPath
  };
};
var ensureParaIdsInternal = async (docx, options) => {
  const { entries, updates, mintedParaIds, assigned, deduplicated } = await planPackageParaIdsInternal(docx);
  if (updates.size === 0) {
    return {
      docx: toUint8Array(docx),
      assigned: 0,
      deduplicated: 0,
      alreadyComplete: true,
      mintedParaIds: []
    };
  }
  if (isDigitallySignedPackage(entries) && options.allowSignedPackageMutation !== true) {
    throw signedPackageMutationError();
  }
  return {
    docx: await writePackageParts(docx, updates),
    assigned,
    deduplicated,
    alreadyComplete: false,
    mintedParaIds
  };
};
var ensureParaIds = (docx, options = {}) => withEnsureParaIdsErrors(() => ensureParaIdsInternal(docx, options));
export {
  ENSURE_PARA_IDS_REASONS,
  EnsureParaIdsError,
  assignPackageParaIds,
  cellsVisiblyEndInParagraphs,
  collectExistingParaIds,
  ensureParaIds,
  isDigitallySignedPackage,
  isWordprocessingElement,
  mintParaId,
  packageStoryParts,
  paragraphMintKeys,
  planPackageParaIds,
  planParaIdsReading,
  signedPackageMutationError,
  storyParagraphSlots,
  writePackageParts,
  writePackagePartsWithOriginals
};
