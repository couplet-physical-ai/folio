// src/docx/server/templatePlan/sourceHeaders.ts
import { Result } from "better-result";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import {
  parseRelationships,
  RELATIONSHIP_TYPES,
  resolveRelativePath
} from "../../relsParser.js";
import { captureVerbatimXml } from "../../verbatimCapture.js";
import {
  cloneElement,
  getLocalName,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS
} from "../../xmlParser.js";
import { EMBEDDED_RELATIONSHIP_TYPES, extensionOf } from "./embeddedParts.js";
import { pageGeometryOf, picturesOverlap } from "./headerOverlap.js";
import { withoutPageNumbers } from "./headerPageNumbers.js";
import { readPartText, relationshipsPathFor } from "./package.js";
import { createStoryState, readParagraph, toggleOf, walkBlocks } from "./story.js";
import {
  elementChildren,
  rangeOf,
  readRawPart,
  relationshipAttr,
  wAttr,
  wChild,
  wName
} from "./xml.js";
var HEADER_KINDS = ["first", "default", "even"];
var FAMILIES = ["header", "footer"];
var REFERENCE = {
  header: "headerReference",
  footer: "footerReference"
};
var NO_LEFT_OUT = () => ({
  firstPageParts: 0,
  evenPageParts: 0,
  sharedParts: 0,
  unsupportedObjects: 0,
  laterSectionParts: 0,
  pageNumbers: 0
});
var SHOWN = new Set([
  "drawing",
  "pict",
  "object",
  "fldSimple",
  "fldChar"
]);
var showsAnything = (root, texts) => {
  if (texts.some((text) => text.trim() !== "")) {
    return true;
  }
  const stack = [root];
  while (stack.length > 0) {
    const element = stack.pop();
    if (element === undefined) {
      continue;
    }
    if (SHOWN.has(getLocalName(element.name ?? ""))) {
      return true;
    }
    stack.push(...elementChildren(element));
  }
  return false;
};
var carriable = (block, relationships, holds) => {
  const stack = [block];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === undefined) {
      continue;
    }
    for (const [name, value] of Object.entries(node.attributes ?? {})) {
      const colon = name.indexOf(":");
      if (value === undefined || colon === -1 || name.startsWith("xmlns:")) {
        continue;
      }
      const uri = resolveNamespaceUri(node.namespaceScope, name.slice(0, colon));
      if (!OFFICE_RELATIONSHIP_NAMESPACE_URIS.has(uri ?? "")) {
        continue;
      }
      const relationship = relationships.get(String(value));
      const fine = relationship !== undefined && (relationship.targetMode === "External" || EMBEDDED_RELATIONSHIP_TYPES.has(relationship.type) && holds(relationship.target));
      if (!fine) {
        return false;
      }
    }
    stack.push(...elementChildren(node));
  }
  return true;
};
var partParagraphTexts = (root) => {
  const state = createStoryState();
  const texts = [];
  walkBlocks(root, {
    paragraph: (paragraph) => {
      texts.push(readParagraph(paragraph, state).text);
    },
    tableStart: () => {},
    cellStart: () => {},
    tableEnd: () => {},
    unread: () => {},
    tracked: () => {}
  });
  return texts;
};
var showsPageNumber = (root) => {
  const state = createStoryState();
  walkBlocks(root, {
    paragraph: (paragraph) => {
      readParagraph(paragraph, state);
    },
    tableStart: () => {},
    cellStart: () => {},
    tableEnd: () => {},
    unread: () => {},
    tracked: () => {}
  });
  return state.fields.some(({ kind }) => kind === "PAGE");
};
var firstSectionOf = (body) => {
  for (const block of elementChildren(body)) {
    if (wName(block) === "p") {
      const sectPr = wChild(wChild(block, "pPr"), "sectPr");
      if (sectPr !== null) {
        return sectPr;
      }
    }
  }
  return wChild(body, "sectPr");
};
var referencesOf = (sectPr, family) => {
  const out = new Map;
  for (const child of elementChildren(sectPr)) {
    if (wName(child) !== REFERENCE[family]) {
      continue;
    }
    const kind = wAttr(child, "type") ?? "default";
    const id = relationshipAttr(child, "id");
    if (HEADER_KINDS.includes(kind) && id !== null) {
      out.set(kind, id);
    }
  }
  return out;
};
var outputReferences = (body, family, base = null) => {
  const out = new Map;
  for (const block of elementChildren(body)) {
    const own = wName(block) === "sectPr" ? block : null;
    const sectPr = wName(block) === "p" ? wChild(wChild(block, "pPr"), "sectPr") : own;
    for (const [kind, id] of referencesOf(sectPr, family)) {
      out.set(kind, id);
    }
    if (base !== null && sectPr === base) {
      break;
    }
  }
  return out;
};
var baseSectionOf = (body, index) => {
  const sections = sectionsOf(body);
  return index === undefined ? sections.at(-1) ?? null : sections[index] ?? null;
};
var familyPathOf = ({ pkg }, family, id) => {
  const relationship = pkg.documentRelationships.get(id);
  if (relationship === undefined || relationship.type !== RELATIONSHIP_TYPES[family] || relationship.targetMode === "External") {
    return null;
  }
  const path = pkg.resolveDocumentTarget(relationship.target);
  return pkg.paths.has(path) ? path : null;
};
var evenPagesDiffer = async ({
  pkg
}) => {
  const xml = await readPartText(pkg, pkg.partPath("settings"));
  if (Result.isError(xml)) {
    return xml;
  }
  const part = xml.value === null ? null : readRawPart("settings", xml.value);
  return Result.ok(toggleOf(wChild(part?.root ?? null, "evenAndOddHeaders")) === true);
};
var readFamilyPart = async (document, path) => {
  const xml = await readPartText(document.pkg, path);
  if (Result.isError(xml)) {
    return xml;
  }
  const part = path === null || xml.value === null ? null : readRawPart(path, xml.value);
  if (path === null || part === null) {
    return Result.ok(null);
  }
  const relationshipsPath = relationshipsPathFor(path);
  const relationshipsXml = document.pkg.paths.has(relationshipsPath) ? await readPartText(document.pkg, relationshipsPath) : Result.ok(null);
  if (Result.isError(relationshipsXml)) {
    return relationshipsXml;
  }
  const relationships = parseRelationships(relationshipsXml.value ?? "");
  const holds = (target) => document.pkg.paths.has(resolveRelativePath(relationshipsPath, target));
  const all = elementChildren(part.root).filter((child) => wName(child) !== "sectPr");
  const blocks = all.filter((block) => carriable(block, relationships, holds));
  return Result.ok({
    path,
    root: part.root,
    relationships,
    blocks,
    unsupported: all.length - blocks.length,
    texts: partParagraphTexts(cloneElement(part.root, { elements: blocks }))
  });
};
var sameContent = (a, b) => a === b || a !== null && b !== null && (a.path === b.path || a.texts.length === b.texts.length && a.texts.every((text, index) => text === b.texts[index]));
var sectionsOf = (body) => {
  const sections = [];
  for (const block of elementChildren(body)) {
    const sectPr = wName(block) === "p" ? wChild(wChild(block, "pPr"), "sectPr") : null;
    if (sectPr !== null) {
      sections.push(sectPr);
    }
  }
  const last = wChild(body, "sectPr");
  if (last !== null) {
    sections.push(last);
  }
  return sections;
};
var sectionReferences = (sections, index, family) => {
  const out = new Map;
  for (const section of sections.slice(0, index + 1)) {
    for (const [kind, id] of referencesOf(section, family)) {
      out.set(kind, id);
    }
  }
  return out;
};
var carryFamily = async (source, family, section, { titlePage, evenPages, sourceEven }, leftOut, references = referencesOf(section, family)) => {
  const shown = new Map;
  for (const kind of HEADER_KINDS) {
    const id = references.get(kind);
    const path = id === undefined ? null : familyPathOf(source, family, id);
    const part = await readFamilyPart(source, path);
    if (Result.isError(part)) {
      return part;
    }
    shown.set(kind, part.value !== null && showsAnything(part.value.root, part.value.texts) ? part.value : null);
  }
  const others = shown.get("default") ?? null;
  const firstPage = toggleOf(wChild(section, "titlePg")) === true ? shown.get("first") ?? null : others;
  const even = sourceEven ? shown.get("even") ?? null : others;
  const out = new Map;
  if (others !== null) {
    out.set("default", others);
  }
  if (titlePage) {
    if (firstPage !== null) {
      out.set("first", firstPage);
    }
  } else if (firstPage !== null && !sameContent(firstPage, others)) {
    leftOut.firstPageParts += 1;
  }
  if (evenPages) {
    if (even !== null) {
      out.set("even", even);
    }
  } else if (even !== null && !sameContent(even, others)) {
    leftOut.evenPageParts += 1;
  }
  return Result.ok(out);
};
var plannedHeaderWrites = async (source, template, starts = [], base = null) => {
  const leftOut = NO_LEFT_OUT();
  const templateEven = await evenPagesDiffer(template);
  if (Result.isError(templateEven)) {
    return templateEven;
  }
  const sourceEven = await evenPagesDiffer(source);
  if (Result.isError(sourceEven)) {
    return sourceEven;
  }
  const pages = {
    titlePage: toggleOf(wChild(base ?? wChild(template.body, "sectPr"), "titlePg")) === true,
    evenPages: templateEven.value,
    sourceEven: sourceEven.value
  };
  const section = firstSectionOf(source.body);
  const writes = [];
  for (const family of FAMILIES) {
    const carried = await carryFamily(source, family, section, pages, leftOut);
    if (Result.isError(carried)) {
      return carried;
    }
    const references = outputReferences(template.body, family, base);
    const pathOf = (kind) => {
      const id = references.get(kind);
      return id === undefined ? null : familyPathOf(template, family, id);
    };
    const written = new Set;
    for (const kind of HEADER_KINDS) {
      const part = carried.value.get(kind);
      if (part === undefined) {
        continue;
      }
      const path = pathOf(kind);
      if (path === null) {
        writes.push({ family, kind, source: part, templatePath: null });
        continue;
      }
      const agree = HEADER_KINDS.filter((other) => other !== kind && pathOf(other) === path).every((other) => sameContent(carried.value.get(other) ?? null, part));
      if (!agree) {
        leftOut.sharedParts += 1;
        continue;
      }
      if (!written.has(path)) {
        written.add(path);
        writes.push({ family, kind, source: part, templatePath: path });
      }
    }
  }
  const later = await laterSectionWrites(source, template, starts, pages, leftOut, base);
  if (Result.isError(later)) {
    return later;
  }
  writes.push(...later.value);
  leftOut.unsupportedObjects = writes.reduce((total, { source: part }) => total + part.unsupported, 0);
  const numbered = await numberedKinds(template, base);
  if (Result.isError(numbered)) {
    return numbered;
  }
  const unnumbered = new Map;
  const unnumberedOf = (part) => {
    const known = unnumbered.get(part);
    if (known !== undefined) {
      return known;
    }
    const stripped = withoutPageNumbers(part.blocks);
    const value = stripped.removed === 0 ? part : {
      ...part,
      blocks: stripped.blocks,
      texts: partParagraphTexts(cloneElement(part.root, { elements: stripped.blocks }))
    };
    unnumbered.set(part, value);
    return value;
  };
  for (const write of writes) {
    if (!numbered.value.has(write.kind)) {
      continue;
    }
    const part = unnumberedOf(write.source);
    if (part !== write.source) {
      leftOut.pageNumbers += 1;
      write.source = part;
    }
  }
  return Result.ok({ writes, leftOut });
};
var numberedKinds = async (template, base) => {
  const kinds = new Set;
  for (const family of FAMILIES) {
    const references = outputReferences(template.body, family, base);
    for (const kind of HEADER_KINDS) {
      const id = references.get(kind);
      const path = id === undefined ? null : familyPathOf(template, family, id);
      const root = await partRootOf(template, path);
      if (Result.isError(root)) {
        return root;
      }
      if (root.value !== null && showsPageNumber(root.value)) {
        kinds.add(kind);
      }
    }
  }
  return Result.ok(kinds);
};
var LATER_KINDS = ["default", "even"];
var laterSectionWrites = async (source, template, starts, pages, leftOut, base) => {
  const sections = sectionsOf(source.body);
  const representatives = [0, ...starts];
  const writes = [];
  for (const family of FAMILIES) {
    const shown = [];
    for (const [index, section] of sections.entries()) {
      const carried = await carryFamily(source, family, section, { ...pages, titlePage: index === 0 && pages.titlePage }, NO_LEFT_OUT(), sectionReferences(sections, index, family));
      if (Result.isError(carried)) {
        return carried;
      }
      shown.push(carried.value);
    }
    const first = shown[0] ?? new Map;
    const references = outputReferences(template.body, family, base);
    const counted = new Set;
    for (const [index, parts] of shown.entries()) {
      let output = 0;
      for (const [position, start] of representatives.entries()) {
        if (start <= index) {
          output = position;
        }
      }
      const representative = shown[representatives[output] ?? 0] ?? first;
      for (const kind of LATER_KINDS) {
        const part = parts.get(kind) ?? null;
        if (part === null) {
          continue;
        }
        if (output > 0 && index === representatives[output]) {
          if (!sameContent(part, first.get(kind) ?? null)) {
            const id = references.get(kind);
            writes.push({
              family,
              kind,
              source: part,
              templatePath: id === undefined ? null : familyPathOf(template, family, id),
              section: output
            });
          }
          continue;
        }
        if (index > 0 && !sameContent(part, representative.get(kind) ?? null) && !counted.has(part.path)) {
          counted.add(part.path);
          leftOut.laterSectionParts += 1;
        }
      }
    }
  }
  return Result.ok(writes);
};
var sectionsWithOwnHeaders = async (document, body) => {
  const sections = sectionsOf(body);
  const own = new Set;
  if (sections.length < 2) {
    return Result.ok(own);
  }
  const parts = new Map;
  const shown = async (path) => {
    if (path === null) {
      return Result.ok(null);
    }
    const known = parts.get(path);
    if (known !== undefined) {
      return Result.ok(known);
    }
    const part = await readFamilyPart(document, path);
    if (Result.isError(part)) {
      return part;
    }
    const value = part.value !== null && showsAnything(part.value.root, part.value.texts) ? part.value : null;
    parts.set(path, value);
    return Result.ok(value);
  };
  for (const family of FAMILIES) {
    for (const kind of LATER_KINDS) {
      const pathAt = (index) => {
        const id = sectionReferences(sections, index, family).get(kind);
        return id === undefined ? null : familyPathOf(document, family, id);
      };
      const first = await shown(pathAt(0));
      if (Result.isError(first)) {
        return first;
      }
      let before = first.value;
      for (let index = 1;index < sections.length; index += 1) {
        const part = await shown(pathAt(index));
        if (Result.isError(part)) {
          return part;
        }
        if (part.value !== null && !sameContent(part.value, before)) {
          own.add(index);
        }
        before = part.value;
      }
    }
  }
  return Result.ok(own);
};
var keptSectionEnds = (resolved) => resolved.items.flatMap((item) => {
  if (item.kind !== "paragraph" || item.paragraph.endsSection === null) {
    return [];
  }
  const { parts } = item.paragraph;
  const ending = parts.find(({ block }) => block.read?.hasSectionBreak === true) ?? parts.at(-1);
  return [ending?.block.element ?? null];
});
var outputSectionStarts = (source, ends) => {
  const sections = sectionsOf(source.body);
  return ends.map((paragraph) => {
    const sectPr = paragraph === null ? null : wChild(wChild(paragraph, "pPr"), "sectPr");
    const at = sectPr === null ? undefined : rangeOf(sectPr)?.start;
    const index = at === undefined ? -1 : sections.findIndex((section) => rangeOf(section)?.start === at);
    return index === -1 ? sections.length : index + 1;
  });
};
var STYLE_REFERENCES = new Set([
  "pStyle",
  "rStyle",
  "tblStyle"
]);
var DROPPED = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference"
]);
var DROPPED_ATTRIBUTES = new Set(["paraId", "textId"]);
var picturesOf = async (part, target) => {
  const media = new Map;
  for (const relationship of part.relationships.values()) {
    if (!EMBEDDED_RELATIONSHIP_TYPES.has(relationship.type) || relationship.targetMode === "External") {
      continue;
    }
    const path = target.resolveSourceTarget(part.path, relationship.target);
    const bytes = await target.readSourceBytes(path);
    if (bytes !== null) {
      media.set(path, {
        bytes,
        extension: extensionOf(path),
        relationshipType: relationship.type
      });
    }
  }
  return media;
};
var rehomedBlock = (block, part, media, target, ids = {}) => {
  const state = { refused: false };
  const mapRelationship = (id) => {
    const relationship = part.relationships.get(id);
    if (relationship === undefined) {
      state.refused = true;
      return id;
    }
    if (relationship.targetMode === "External") {
      return target.relationships.add({
        type: relationship.type,
        target: relationship.target,
        external: true
      });
    }
    const path = target.resolveSourceTarget(part.path, relationship.target);
    const picture = media.get(path);
    if (!EMBEDDED_RELATIONSHIP_TYPES.has(relationship.type) || picture === undefined) {
      state.refused = true;
      return id;
    }
    return target.relationships.add({
      type: relationship.type,
      target: target.addMedia(path, picture),
      external: false
    });
  };
  const attributesOf = (node) => {
    const attributes = {};
    for (const [name, value] of Object.entries(node.attributes ?? {})) {
      const colon = name.indexOf(":");
      if (value === undefined || colon !== -1 && ids.keepParagraphIds !== true && DROPPED_ATTRIBUTES.has(name.slice(colon + 1))) {
        continue;
      }
      const uri = colon === -1 || name.startsWith("xmlns:") ? undefined : resolveNamespaceUri(node.namespaceScope, name.slice(0, colon));
      attributes[name] = OFFICE_RELATIONSHIP_NAMESPACE_URIS.has(uri ?? "") ? mapRelationship(String(value)) : value;
    }
    if (getLocalName(node.name ?? "") === "docPr" && attributes["id"] !== undefined) {
      attributes["id"] = String(target.nextDrawingId());
    }
    return attributes;
  };
  const rehome = (node) => {
    if (node.type !== "element") {
      return node;
    }
    const local = getLocalName(node.name ?? "");
    if (DROPPED.has(local) || local === "numPr" || STYLE_REFERENCES.has(local) && !target.hasStyle(wAttr(node, "val") ?? "")) {
      return null;
    }
    return cloneElement(node, {
      attributes: attributesOf(node),
      ...node.elements === undefined ? {} : {
        elements: node.elements.flatMap((child) => {
          const kept = rehome(child);
          return kept === null ? [] : [kept];
        })
      }
    });
  };
  const copied = rehome(block);
  if (state.refused || copied === null) {
    return null;
  }
  const ownId = wAttr(block, "id");
  const idName = Object.keys(copied.attributes ?? {}).find((name) => name.endsWith(":id") && !name.startsWith("xmlns"));
  const rehomed = ids.blockId === undefined || ownId === null || idName === undefined ? copied : cloneElement(copied, {
    attributes: { ...copied.attributes, [idName]: ids.blockId(ownId) }
  });
  const declared = {};
  for (const [name, value] of Object.entries(part.root.attributes ?? {})) {
    if (name.startsWith("xmlns") || name.endsWith(":Ignorable")) {
      declared[name] = value;
    }
  }
  return captureVerbatimXml(cloneElement(rehomed, {
    attributes: { ...declared, ...rehomed.attributes }
  }));
};
var copyPartContent = async (part, target, ids = {}, blocks = part.blocks) => {
  const media = await picturesOf(part, target);
  let unsupported = 0;
  const copied = [];
  for (const block of blocks) {
    const xml = rehomedBlock(block, part, media, target, ids);
    if (xml === null) {
      unsupported += 1;
    } else {
      copied.push(xml);
    }
  }
  return { markup: copied.join(""), unsupported };
};
var partRootOf = async (document, path) => {
  const xml = await readPartText(document.pkg, path);
  if (Result.isError(xml)) {
    return xml;
  }
  return Result.ok(path === null || xml.value === null ? null : readRawPart(path, xml.value)?.root ?? null);
};
var verifyCarriedHeaders = async ({
  source,
  template,
  output,
  starts = [],
  base = null
}) => {
  const planned = await plannedHeaderWrites(source, template, starts, base);
  if (Result.isError(planned)) {
    return planned;
  }
  const numbered = await numberedKinds(template, base);
  if (Result.isError(numbered)) {
    return numbered;
  }
  const outputSections = sectionsOf(output.body);
  const kept = [];
  let pageNumbersTwice = 0;
  let pictureOverlaps = 0;
  const mismatched = [];
  for (const write of planned.value.writes) {
    const id = (outputSections.length === 0 ? outputReferences(output.body, write.family) : sectionReferences(outputSections, write.section ?? 0, write.family)).get(write.kind);
    const path = id === undefined ? null : familyPathOf(output, write.family, id);
    const outputRoot = await partRootOf(output, path);
    if (Result.isError(outputRoot)) {
      return outputRoot;
    }
    const templateRoot = await partRootOf(template, write.templatePath);
    if (Result.isError(templateRoot)) {
      return templateRoot;
    }
    const expected = [
      ...templateRoot.value === null ? [] : partParagraphTexts(templateRoot.value),
      ...write.source.texts
    ];
    const actual = outputRoot.value === null ? null : partParagraphTexts(outputRoot.value);
    if (path === null || actual === null || actual.length !== expected.length || actual.some((text, index) => text !== expected[index])) {
      mismatched.push(`${write.kind} ${write.family}`);
      continue;
    }
    if (numbered.value.has(write.kind) && showsPageNumber(cloneElement(write.source.root, { elements: write.source.blocks }))) {
      pageNumbersTwice += 1;
    }
    const page = pageGeometryOf((outputSections.length === 0 ? null : outputSections[write.section ?? 0]) ?? wChild(output.body, "sectPr"));
    if (write.family === "header" && templateRoot.value !== null && page !== null && picturesOverlap(elementChildren(templateRoot.value).filter((child) => wName(child) !== "sectPr"), write.source.blocks, page)) {
      pictureOverlaps += 1;
    }
    kept.push({
      family: write.family,
      kind: write.kind,
      part: path,
      paragraphs: write.source.texts.length,
      created: write.templatePath === null || write.section !== undefined,
      ...write.section === undefined ? {} : { section: write.section }
    });
  }
  return Result.ok({
    report: {
      kept,
      leftOut: planned.value.leftOut,
      pageNumbersTwice,
      pictureOverlaps
    },
    mismatched
  });
};
export {
  baseSectionOf,
  copyPartContent,
  evenPagesDiffer,
  familyPathOf,
  firstSectionOf,
  keptSectionEnds,
  outputReferences,
  outputSectionStarts,
  partParagraphTexts,
  plannedHeaderWrites,
  readFamilyPart,
  sectionsOf,
  sectionsWithOwnHeaders,
  showsPageNumber,
  verifyCarriedHeaders
};
