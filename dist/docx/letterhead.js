// src/docx/letterhead.ts
import { Result, TaggedError } from "better-result";
import { parseStreamingXmlWithSourceRanges } from "@stll/docx-core/xml";
import { readDocxZip } from "@stll/docx-core/zip";
import {
  readContentTypes,
  registerContentTypeParts
} from "./contentTypeRegistry.js";
import {
  decodedTarget,
  relationshipsPartOf,
  relationshipTargetPath,
  relativeTarget
} from "./copiedPackageParts.js";
import { parseHeaderFooterType } from "./headerFooterRefParser.js";
import {
  applyLetterheadSection,
  captureLetterheadFragment,
  letterheadRelationshipNamespace
} from "./letterheadSection.js";
import { EMPTY_RELS_XML, relationshipAppender } from "./partRelationships.js";
import { RELATIONSHIP_TYPES, relationshipsFromRoot } from "./relsParser.js";
import { updateEvenAndOddHeaders } from "./settingsHeaderFooterUpdate.js";
import {
  findChildByNamespaceUri,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  parseBooleanElement,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
import { appendToXmlRoot } from "./xmlRootInsertion.js";
var LETTERHEAD_ERROR_CODES = {
  invalidDocument: "invalid_document",
  invalidLetterhead: "invalid_letterhead",
  unsupportedMultipleSections: "unsupported_multiple_sections",
  unsupportedLinkedMedia: "unsupported_linked_media"
};
var LetterheadErrorBase = TaggedError("LetterheadError");

class LetterheadError extends LetterheadErrorBase {
}
var PACKAGE_RELS_PATH = "_rels/.rels";
var CONTENT_TYPES_PATH = "[Content_Types].xml";
var DEFAULT_DOCUMENT_PATH = "word/document.xml";
var HEADER_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml";
var FOOTER_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml";
var {
  invalidDocument,
  invalidLetterhead,
  unsupportedLinkedMedia,
  unsupportedMultipleSections
} = LETTERHEAD_ERROR_CODES;
var invalid = (code, message) => new LetterheadError({ code, message });
var wordChild = (root, localName) => findChildByNamespaceUri(root, WORDPROCESSINGML_NAMESPACE_URIS, localName) ?? undefined;
var wordAttr = (node, localName) => getAttributeByNamespaceUri(node, WORDPROCESSINGML_NAMESPACE_URIS, localName);
var isWord = (node) => WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(node) ?? "");
var readPackage = async (data, code) => {
  const zip = await readDocxZip(data);
  const text = async (path) => {
    const entry = zip.entry(path);
    if (!entry)
      return;
    const result = await Result.tryPromise({
      try: () => entry.text(),
      catch: () => invalid(code, `Unreadable DOCX part: ${path}`)
    });
    if (result.isErr())
      throw result.error;
    return result.value;
  };
  const rootOf = (xml, name) => {
    const parsed = parseStreamingXmlWithSourceRanges(xml);
    if (parsed.status !== "parsed")
      throw invalid(code, `Unreadable ${name} XML`);
    const [root, extra] = getChildElements(parsed.value);
    if (extra)
      throw invalid(code, `Unexpected second ${name} root`);
    if (!root || !isWord(root) || getLocalName(root.name) !== name)
      throw invalid(code, `Expected a ${name} part`);
    return root;
  };
  const relations = async (path) => {
    const writer = relationshipAppender(await text(path) ?? EMPTY_RELS_XML);
    if (!writer)
      throw invalid(code, `Invalid relationships in ${path}`);
    const entries = relationshipsFromRoot(writer.root);
    if (entries.size !== getChildElements(writer.root).length)
      throw invalid(code, `Incomplete relationships in ${path}`);
    return { writer, entries };
  };
  const rootRels = await relations(PACKAGE_RELS_PATH);
  const officeDoc = [...rootRels.entries.values()].find((rel) => rel.type === RELATIONSHIP_TYPES.officeDocument);
  if (officeDoc?.targetMode === "External")
    throw invalid(code, "Expected an embedded main document");
  const path = officeDoc ? decodedTarget(officeDoc.target).replace(/^\/+/, "") : DEFAULT_DOCUMENT_PATH;
  const xml = await text(path);
  if (xml === undefined)
    throw invalid(code, `Missing ${path}`);
  const root = rootOf(xml, "document");
  const body = wordChild(root, "body");
  if (!body)
    throw invalid(code, "Missing document body");
  if (hasParagraphSectPr(body))
    throw invalid(unsupportedMultipleSections, "Letterheads support only single-section documents");
  const section = wordChild(body, "sectPr");
  const rels = await relations(relationshipsPartOf(path));
  const contentTypesXml = await text(CONTENT_TYPES_PATH);
  if (contentTypesXml === undefined)
    throw invalid(code, "Missing content type registry");
  const registry = readContentTypes(contentTypesXml);
  const related = async (type) => {
    const rel = [...rels.entries.values()].find((item) => item.type === type);
    if (!rel)
      return;
    if (rel.targetMode === "External")
      throw invalid(code, "Expected an embedded document part");
    const partPath = relationshipTargetPath(path, rel.target);
    const partXml = await text(partPath);
    if (partXml === undefined)
      throw invalid(code, `Missing ${partPath}`);
    return { path: partPath, xml: partXml };
  };
  return {
    zip,
    path,
    xml,
    root,
    body,
    section,
    rels,
    related,
    relations,
    rootOf,
    text,
    contentTypesXml,
    registry
  };
};
var hasParagraphSectPr = (body) => {
  const stack = getChildElements(body);
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node)
      continue;
    const local = getLocalName(node.name ?? "");
    if (local === "pPr") {
      if (wordChild(node, "sectPr") !== undefined) {
        return true;
      }
      continue;
    }
    if (local === "sectPr") {
      continue;
    }
    stack.push(...getChildElements(node));
  }
  return false;
};
var readHeaderFooterRefs = (sectPr, code) => {
  const refs = new Map;
  for (const child of getChildElements(sectPr)) {
    if (!isWord(child))
      continue;
    const local = getLocalName(child.name);
    if (local !== "headerReference" && local !== "footerReference")
      continue;
    const family = local === "headerReference" ? "header" : "footer";
    const type = parseHeaderFooterType(wordAttr(child, "type"));
    const rId = getAttributeByNamespaceUri(child, OFFICE_RELATIONSHIP_NAMESPACE_URIS, "id");
    if (!rId)
      throw invalid(code, "Invalid header or footer reference");
    const slot = `${family}/${type}`;
    const prior = refs.get(slot);
    if (prior && prior.rId !== rId)
      throw invalid(code, `Conflicting references for ${slot}`);
    refs.set(slot, { family, type, rId });
  }
  return [...refs.values()];
};
var collectReferencedStyleIds = (root) => {
  const ids = new Set;
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node)
      continue;
    const local = getLocalName(node.name ?? "");
    if (local === "pStyle" || local === "rStyle" || local === "tblStyle") {
      const val = wordAttr(node, "val");
      if (val)
        ids.add(val);
    }
    stack.push(...getChildElements(node));
  }
  return ids;
};
var createPartWriter = (target) => {
  const additions = [];
  const namespace = letterheadRelationshipNamespace(target.root);
  const localize = (rel) => ({
    ...rel,
    type: rel.type.replace(NAMESPACES.r, namespace)
  });
  const occupied = new Set(target.zip.paths().map((path) => path.toLowerCase()));
  const available = (path) => !occupied.has(path.toLowerCase()) && !occupied.has(relationshipsPartOf(path).toLowerCase());
  const counters = new Map;
  const allocate = (stem, ext) => {
    const prefix = dir + stem;
    let index = counters.get(prefix) ?? 1;
    while (!available(`${prefix}${index}.${ext}`))
      index += 1;
    counters.set(prefix, index + 1);
    const path = `${prefix}${index}.${ext}`;
    occupied.add(path.toLowerCase());
    return path;
  };
  const overrides = [];
  const dir = target.path.slice(0, target.path.lastIndexOf("/") + 1);
  const register = (path, contentType) => {
    overrides.push({ partName: `/${path}`, contentType });
  };
  const relate = (path, type, contentType) => {
    const id = target.rels.writer.nextId();
    additions.push({ id, type, target: relativeTarget(target.path, path) });
    register(path, contentType);
    return id;
  };
  const newPath = (kind) => {
    const standard = `${dir}${kind}.xml`;
    const path = available(standard) ? standard : allocate(`${kind}_lh_`, "xml");
    relate(path, RELATIONSHIP_TYPES[kind], `application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}+xml`);
    return path;
  };
  const commit = () => {
    target.zip.set(relationshipsPartOf(target.path), target.rels.writer.withEntries(additions.map(localize)));
    target.zip.set(CONTENT_TYPES_PATH, registerContentTypeParts(target.contentTypesXml, overrides));
  };
  return { target, register, relate, newPath, commit, allocate, localize };
};
var copyMissingStyles = async (writer, source, referencedStyleIds) => {
  if (!referencedStyleIds.size)
    return;
  const { target } = writer;
  const sourcePart = await source.related(RELATIONSHIP_TYPES.styles);
  if (!sourcePart)
    return;
  const sourceStyles = source.rootOf(sourcePart.xml, "styles");
  const targetPart = await target.related(RELATIONSHIP_TYPES.styles);
  const targetXml = targetPart?.xml ?? `<w:styles xmlns:w="${getNamespaceUri(target.root)}"/>`;
  const targetStyles = target.rootOf(targetXml, "styles");
  const byId = (root) => {
    const styles = new Map;
    for (const style of getChildElements(root)) {
      if (!isWord(style) || getLocalName(style.name) !== "style")
        continue;
      const id = wordAttr(style, "styleId");
      if (id)
        styles.set(id, style);
    }
    return styles;
  };
  const existing = byId(targetStyles);
  const available = byId(sourceStyles);
  const additions = [];
  const pending = new Set(referencedStyleIds);
  for (const id of pending) {
    if (existing.has(id))
      continue;
    const style = available.get(id);
    if (!style)
      continue;
    additions.push(captureLetterheadFragment(style, targetStyles));
    for (const name of ["basedOn", "next", "link"]) {
      const link = wordChild(style, name);
      const ref = link && wordAttr(link, "val");
      if (ref)
        pending.add(ref);
    }
  }
  if (!additions.length)
    return;
  if (!targetStyles.name)
    throw invalid(invalidDocument, "Missing styles root");
  target.zip.set(targetPart?.path ?? writer.newPath("styles"), appendToXmlRoot(targetXml, {
    rootName: targetStyles.name,
    markup: additions.join("")
  }));
};
var copyHeaderSetting = async (writer, source) => {
  const { target } = writer;
  const [from, to] = await Promise.all([
    source.related(RELATIONSHIP_TYPES.settings),
    target.related(RELATIONSHIP_TYPES.settings)
  ]);
  const enabled = from !== undefined && parseBooleanElement(wordChild(source.rootOf(from.xml, "settings"), "evenAndOddHeaders"));
  if (!to && !enabled)
    return;
  const xml = to?.xml ?? `<w:settings xmlns:w="${getNamespaceUri(target.root)}"/>`;
  const updated = updateEvenAndOddHeaders(xml, enabled || undefined);
  if (updated === null)
    throw invalid(invalidDocument, "Cannot update header settings");
  target.zip.set(to?.path ?? writer.newPath("settings"), updated);
};
var copyStoryRelationships = async ({
  source,
  writer,
  sourcePath,
  destination,
  media
}) => {
  const { entries } = await source.relations(relationshipsPartOf(sourcePath));
  if (!entries.size)
    return;
  const rewritten = [];
  for (const rel of entries.values()) {
    const external = rel.targetMode === "External";
    if (external && rel.type === RELATIONSHIP_TYPES.hyperlink) {
      rewritten.push(rel);
      continue;
    }
    if (external || rel.type !== RELATIONSHIP_TYPES.image)
      throw invalid(unsupportedLinkedMedia, "Only embedded images and external hyperlinks are supported in letterhead stories");
    const path = relationshipTargetPath(sourcePath, rel.target);
    let output = media.get(path);
    if (!output) {
      const image = source.zip.entry(path);
      const contentType = source.registry.contentTypeOf(path);
      if (!image || !contentType?.startsWith("image/"))
        throw invalid(invalidLetterhead, `Missing image or content type: ${path}`);
      const extension = /\.(?<suffix>[a-z0-9]{1,16})$/iu.exec(path)?.groups?.["suffix"] ?? "bin";
      output = writer.allocate("media/letterhead_", extension);
      const bytes = await image.bytes();
      writer.target.zip.set(output, bytes);
      writer.register(output, contentType);
      media.set(path, output);
    }
    rewritten.push({ ...rel, target: relativeTarget(destination, output) });
  }
  const empty = relationshipAppender(EMPTY_RELS_XML);
  if (!empty)
    throw invalid(invalidLetterhead, "Cannot create story relationships");
  writer.target.zip.set(relationshipsPartOf(destination), empty.withEntries(rewritten.map(writer.localize)));
};
var open = async (data, code) => {
  const result = await Result.tryPromise({
    try: () => readPackage(data, code),
    catch: (cause) => cause instanceof LetterheadError ? cause : invalid(code, "Cannot read DOCX package")
  });
  if (result.isErr())
    throw result.error;
  return result.value;
};
var apply = async ({
  document,
  letterhead,
  ifDocumentHasHeaders = "skip-if-present"
}) => {
  const target = await open(document, invalidDocument);
  const skipped = (reason) => ({
    docx: document,
    applied: false,
    reason,
    copiedParts: { headers: 0, footers: 0, media: 0 }
  });
  if (ifDocumentHasHeaders === "skip-if-present" && target.section && readHeaderFooterRefs(target.section, invalidDocument).length > 0)
    return skipped("document_has_headers");
  const source = await open(letterhead, invalidLetterhead);
  if (!source.section)
    return skipped("letterhead_has_no_headers");
  const refs = readHeaderFooterRefs(source.section, invalidLetterhead);
  if (!refs.length)
    return skipped("letterhead_has_no_headers");
  const writer = createPartWriter(target);
  const media = new Map;
  const styles = new Set;
  const stories = new Map;
  const copiedParts = { headers: 0, footers: 0, media: 0 };
  const outputRefs = [];
  for (const ref of refs) {
    const rel = source.rels.entries.get(ref.rId);
    if (!rel || rel.type !== RELATIONSHIP_TYPES[ref.family] || rel.targetMode === "External")
      throw invalid(invalidLetterhead, `Invalid ${ref.family} relationship`);
    const path = relationshipTargetPath(source.path, rel.target);
    const key = `${ref.family}:${path}`;
    let id = stories.get(key);
    if (!id) {
      const story = await source.text(path);
      if (story === undefined)
        throw invalid(invalidLetterhead, `Missing ${ref.family} part`);
      const header = ref.family === "header";
      const partRoot = source.rootOf(story, header ? "hdr" : "ftr");
      for (const style of collectReferencedStyleIds(partRoot))
        styles.add(style);
      const destination = writer.allocate(`${ref.family}_lh_`, "xml");
      target.zip.set(destination, getNamespaceUri(target.root) === getNamespaceUri(partRoot) ? story : captureLetterheadFragment(partRoot, target.root));
      await copyStoryRelationships({
        source,
        writer,
        sourcePath: path,
        destination,
        media
      });
      id = writer.relate(destination, rel.type, header ? HEADER_CONTENT_TYPE : FOOTER_CONTENT_TYPE);
      stories.set(key, id);
      if (header)
        copiedParts.headers += 1;
      else
        copiedParts.footers += 1;
    }
    outputRefs.push({ ...ref, rId: id });
  }
  const xml = applyLetterheadSection({
    targetDocXml: target.xml,
    targetBody: target.body,
    targetSectPr: target.section,
    lhDocXml: source.xml,
    lhSectPr: source.section,
    refs: outputRefs
  });
  if (xml === undefined)
    throw invalid(invalidDocument, "Cannot update document section");
  target.zip.set(target.path, xml);
  await copyMissingStyles(writer, source, styles);
  await copyHeaderSetting(writer, source);
  copiedParts.media = media.size;
  const output = await Result.tryPromise({
    try: async () => {
      writer.commit();
      return await target.zip.generate();
    },
    catch: () => invalid(invalidDocument, "Cannot write the target document")
  });
  if (output.isErr())
    throw output.error;
  return { docx: output.value, applied: true, copiedParts };
};
var applyLetterhead = (input) => Result.tryPromise({
  try: () => apply(input),
  catch: (cause) => cause instanceof LetterheadError ? cause : invalid(invalidLetterhead, "Cannot read a letterhead part")
});
export {
  LETTERHEAD_ERROR_CODES,
  LetterheadError,
  applyLetterhead
};
