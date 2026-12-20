// src/controller/canonicalClipboard.ts
import { panic, Result } from "better-result";
import { Fragment, Slice } from "prosemirror-model";
import {
  NodeSelection
} from "prosemirror-state";
import { CellSelection, tableNodeTypes } from "prosemirror-tables";
import {
  DRAWING_RAW_XML_MODES,
  NUMBER_FORMATS,
  paragraphNumberingReference,
  relationshipIdOf
} from "@stll/docx-core/model";
import {
  OP_STORIES,
  packageDrawingIdentities,
  packageResourcesOpOf,
  withFreshDrawingIdentity
} from "@stll/docx-core/ops";
import { groundForDocumentOpRefusal } from "../canonical/canonicalRefusalGrounds.js";
import {
  CanonicalSessionError
} from "../canonical/canonicalSession.js";
import {
  isHeaderFooterRelationshipsKey,
  partRelationshipsOf,
  sameRelationship,
  storyPartPath,
  storyRelationshipsKey,
  withRelationshipIds
} from "../docx/copiedPackageParts.js";
import { imageExtensionOf } from "../docx/imageExtensions.js";
import { imageRawXmlFingerprint } from "../docx/imageRawXml.js";
import {
  createNumberingIdAllocator,
  numberingNumIdsTaken
} from "../docx/numberingIds.js";
import { copyParagraphIndentationProjection } from "../docx/paragraphPropertySource.js";
import {
  visitInlineContentSlots,
  visitParagraphRuns,
  withInlineContentRewritten
} from "../docx/paragraphTraversal.js";
import { captureVerbatimXml } from "../docx/verbatimCapture.js";
import {
  findAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  getTextContent,
  NAMESPACES,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  selectAlternateContentBranch
} from "../docx/xmlParser.js";
import {
  groupDrawingAnchorIdsIn,
  outsideGroupDrawing,
  rangeAcrossGroupDrawings
} from "../prosemirror/anchoredTextBoxes.js";
import { expectTextBoxAttrs } from "../prosemirror/attrs/index.js";
import { canonicalSelectionRange } from "../prosemirror/canonicalSelectionRange.js";
import { proseDocToBlocks } from "../prosemirror/conversion/fromProseDoc.js";
import { completeNumberingForDoc } from "../prosemirror/listInstanceReferences.js";
import { marksToTextFormatting } from "../prosemirror/runFormattingFromMarks.js";
import { pastedCells } from "../prosemirror/tableCellPaste.js";
import { expectTextBoxAnchorAttrs } from "../prosemirror/textBoxAnchorAttrs.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import { readModel } from "../types/documentModel.js";
import { bytesToDataUrl } from "../utils/base64.js";
import { base64ToBytes } from "../utils/textEncoding.js";
import {
  createPartCopier,
  storyRelationshipsOf
} from "./canonicalClipboardParts.js";
import {
  flattenClipboardStyleReferences,
  importClipboardStyles
} from "./canonicalClipboardResources.js";
var refuse = (message, ground) => Result.err(new CanonicalSessionError({ ground, message, reason: "refused" }));
var INVALID_CLIPBOARD = {
  condition: CANONICAL_CONDITION.invalidRequest
};
var UNPLACED_BLOCK = INVALID_CLIPBOARD;
var tableRole = (node) => node?.type.spec["tableRole"];
var closedTable = (table, left, right) => {
  if (left <= 1 && right <= 1)
    return table;
  const cells = pastedCells(new Slice(Fragment.from(table), left, right));
  if (cells === null)
    return;
  const rowType = tableNodeTypes(table.type.schema).row;
  return table.type.create(table.attrs, cells.rows.map((row, index) => rowType.create(index < table.childCount ? table.child(index).attrs : null, row)), table.marks);
};
var cellContentOf = (slice) => {
  let { content, openStart, openEnd } = slice;
  while (content.childCount === 1 && openStart > 0 && openEnd > 0) {
    const node = content.child(0);
    const role = tableRole(node);
    if (role !== "table" && role !== "row" && role !== "cell" && role !== "header_cell")
      return;
    content = node.content;
    openStart -= 1;
    openEnd -= 1;
    if (role === "cell" || role === "header_cell")
      return new Slice(content, openStart, openEnd);
  }
  return;
};
var withClosedTableEdges = (slice) => {
  const inCell = cellContentOf(slice);
  if (inCell !== undefined)
    return withClosedTableEdges(inCell);
  const { content } = slice;
  const first = content.firstChild;
  const last = content.lastChild;
  const role = tableRole(first);
  if (role === "row" || role === "cell" || role === "header_cell") {
    if (first === null)
      return slice;
    const cells = pastedCells(slice);
    if (cells === null)
      return;
    const { table, row } = tableNodeTypes(first.type.schema);
    return new Slice(Fragment.from(table.create(null, cells.rows.map((cellsOfRow) => row.create(null, cellsOfRow)))), 0, 0);
  }
  const opensTable = slice.openStart > 1 && tableRole(first) === "table";
  const closesTable = slice.openEnd > 1 && tableRole(last) === "table";
  if (!opensTable && !closesTable)
    return slice;
  const blocks = [];
  content.forEach((node) => blocks.push(node));
  const lastIndex = blocks.length - 1;
  const edges = new Set;
  if (opensTable)
    edges.add(0);
  if (closesTable)
    edges.add(lastIndex);
  for (const index of edges) {
    const node = blocks[index];
    if (node === undefined)
      continue;
    const closed = closedTable(node, opensTable && index === 0 ? slice.openStart : 0, closesTable && index === lastIndex ? slice.openEnd : 0);
    if (closed === undefined)
      return;
    blocks[index] = closed;
  }
  return new Slice(Fragment.from(blocks), opensTable ? 1 : slice.openStart, closesTable ? 1 : slice.openEnd);
};
var withOpenContainersUnwrapped = (slice) => {
  const unwrapEdge = (fragment, open, other, edge) => {
    let current = fragment;
    let depth = open;
    let otherDepth = other;
    let shared = true;
    while (depth > 0) {
      const node = edge === "start" ? current.firstChild : current.lastChild;
      if (node === null || node.type.name === "table")
        break;
      const children = [];
      current.forEach((child) => children.push(child));
      if (node.type.name !== "paragraph") {
        if (node.isTextblock || node.isLeaf || node.childCount === 0)
          break;
        if (depth === 1 && node.isInline)
          break;
        const inner = [];
        node.forEach((child) => inner.push(child));
        current = Fragment.from(edge === "start" ? [...inner, ...children.slice(1)] : [...children.slice(0, -1), ...inner]);
        shared &&= children.length === 1 && otherDepth > 0;
        if (shared)
          otherDepth -= 1;
        depth -= 1;
        continue;
      }
      if (depth === 1)
        break;
      const inline = edge === "start" ? node.content.firstChild : node.content.lastChild;
      if (inline === null || inline.isText || inline.isLeaf)
        break;
      const siblings = [];
      node.content.forEach((child) => siblings.push(child));
      const lifted = [];
      inline.forEach((child) => lifted.push(child));
      const paragraph = node.copy(Fragment.from(edge === "start" ? [...lifted, ...siblings.slice(1)] : [...siblings.slice(0, -1), ...lifted]));
      current = Fragment.from(edge === "start" ? [paragraph, ...children.slice(1)] : [...children.slice(0, -1), paragraph]);
      shared &&= children.length === 1 && siblings.length === 1 && otherDepth > 1;
      if (shared)
        otherDepth -= 1;
      depth -= 1;
    }
    return { fragment: current, open: depth, other: otherDepth };
  };
  const start = unwrapEdge(slice.content, slice.openStart, slice.openEnd, "start");
  const end = unwrapEdge(start.fragment, start.other, start.open, "end");
  return new Slice(end.fragment, end.other, end.open);
};
var BETWEEN_BLOCK_MARKERS = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var pastedBlockOf = (block) => {
  switch (block.type) {
    case "paragraph":
    case "table":
    case "blockSdt":
    case "blockCustomXml":
    case "preservedBlock":
      return block;
    default:
      return BETWEEN_BLOCK_MARKERS.has(block.type) ? undefined : panic(`A clipboard block of kind ${block.type} has no placement.`);
  }
};
var withoutBlockMarkers = (blocks) => {
  for (let index = blocks.length - 1;index >= 0; index -= 1) {
    const block = blocks[index];
    if (block === undefined)
      continue;
    if (BETWEEN_BLOCK_MARKERS.has(block.type)) {
      blocks.splice(index, 1);
      continue;
    }
    if (block.type === "blockSdt" || block.type === "blockCustomXml")
      withoutBlockMarkers(block.content);
  }
};
var clipboardParagraphs = (block, replace = () => {}) => {
  if (block.type === "paragraph")
    return [{ paragraph: block, replace }];
  if (block.type === "preservedBlock")
    return [];
  if (block.type === "blockSdt" || block.type === "blockCustomXml") {
    const places = [];
    for (const [index, inner] of block.content.entries()) {
      const pasted = pastedBlockOf(inner);
      if (pasted === undefined)
        continue;
      const found = clipboardParagraphs(pasted, (next) => {
        block.content[index] = next;
      });
      if (found === undefined)
        return;
      places.push(...found);
    }
    return places;
  }
  const places = [];
  for (const row of block.rows)
    for (const cell of row.cells)
      for (const [index, inner] of cell.content.entries()) {
        const pasted = pastedBlockOf(inner);
        if (pasted === undefined)
          continue;
        const found = clipboardParagraphs(pasted, (next) => {
          cell.content[index] = next;
        });
        if (found === undefined)
          return;
        places.push(...found);
      }
  return places;
};
var clipboardTables = (blocks) => blocks.flatMap((block) => {
  switch (block.type) {
    case "table":
      return [
        block,
        ...clipboardTables(block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.content)))
      ];
    case "blockSdt":
    case "blockCustomXml":
      return clipboardTables(block.content);
    default:
      return [];
  }
});
var nestedParagraphs = (blocks) => blocks.flatMap((block) => {
  switch (block.type) {
    case "paragraph":
      return [block];
    case "table":
      return nestedParagraphs(block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.content)));
    case "blockSdt":
    case "blockCustomXml":
      return nestedParagraphs(block.content);
    default:
      return [];
  }
});
var withoutTableCaptures = (table) => {
  if (table.formatting !== undefined) {
    delete table.formatting.sourceXml;
    delete table.formatting.gridSourceXml;
  }
  for (const row of table.rows) {
    if (row.formatting !== undefined)
      delete row.formatting.sourceXml;
    for (const cell of row.cells)
      if (cell.formatting !== undefined)
        delete cell.formatting.sourceXml;
  }
};
var withoutContainedTableCaptures = (blocks) => {
  for (const table of clipboardTables(blocks))
    withoutTableCaptures(table);
};
var cloneClipboardBlock = (block) => {
  const clone = structuredClone(block);
  withoutContainedTableCaptures([clone]);
  if (clone.type === "blockSdt" || clone.type === "blockCustomXml")
    withoutBlockMarkers(clone.content);
  const sources = clipboardParagraphs(block) ?? [];
  const targets = clipboardParagraphs(clone) ?? [];
  for (const [index, { paragraph: target }] of targets.entries()) {
    const source = sources[index]?.paragraph;
    if (source !== undefined)
      copyParagraphIndentationProjection({ target, source });
  }
  return clone;
};
var IMAGE_RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";
var HYPERLINK_RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink";
var MAX_CLIPBOARD_IMAGE_BYTES = 16 * 1024 * 1024;
var isNumberFormat = (format) => NUMBER_FORMATS.some((value) => value === format);
var numberFormatFields = (format) => {
  if (isNumberFormat(format))
    return { numFmt: format };
  switch (format) {
    case "decimalZero3":
      return { numFmt: "custom", numFmtFormat: "000" };
    case "decimalZero4":
      return { numFmt: "custom", numFmtFormat: "0000" };
    case "decimalZero5":
      return { numFmt: "custom", numFmtFormat: "00000" };
    default: {
      const exhaustive = format;
      return exhaustive;
    }
  }
};
var importNumbering = ({
  destination,
  source,
  paragraphs,
  mode,
  sourceKind,
  extraIds,
  styleIds
}) => {
  if (mode === "move")
    return Result.ok({
      numbering: destination,
      numIds: new Map
    });
  const references = paragraphs.flatMap((paragraph) => {
    const formats = [
      paragraph.formatting,
      ...(paragraph.propertyChanges ?? []).map((change) => change.previousFormatting)
    ];
    return formats.flatMap((formatting) => formatting?.numPr?.kind === "reference" ? [formatting.numPr.numId] : []);
  });
  references.push(...extraIds ?? []);
  if (references.length === 0)
    return Result.ok({
      numbering: destination,
      numIds: new Map
    });
  if (source === undefined)
    return refuse("The clipboard list has no numbering definition.", INVALID_CLIPBOARD);
  const sourceDefinitions = source;
  if (references.some((id) => !sourceDefinitions.nums.some(({ numId }) => numId === id)))
    return refuse("The clipboard list has no numbering definition.", INVALID_CLIPBOARD);
  const used = new Set(references);
  const sourceNums = source.nums.filter(({ numId }) => used.has(numId));
  const usedAbstracts = new Set(sourceNums.map(({ abstractNumId }) => abstractNumId));
  source = {
    ...source,
    nums: structuredClone(sourceNums),
    abstractNums: structuredClone(source.abstractNums.filter(({ abstractNumId }) => usedAbstracts.has(abstractNumId)))
  };
  if (sourceKind === "normalizedSlice") {
    for (const paragraph of paragraphs) {
      const rendering = paragraph.listRendering;
      if (rendering === undefined)
        continue;
      const instance = source.nums.find(({ numId }) => numId === rendering.numId);
      const definition = source.abstractNums.find(({ abstractNumId }) => abstractNumId === instance?.abstractNumId);
      if (definition === undefined)
        return refuse("The clipboard list has no abstract definition.", INVALID_CLIPBOARD);
      const level = definition.levels.find(({ ilvl }) => ilvl === rendering.level);
      if (level === undefined)
        return refuse("The clipboard list level could not be imported.", INVALID_CLIPBOARD);
      Object.assign(level, {
        ...numberFormatFields(rendering.numFmt ?? (rendering.isBullet ? "bullet" : "decimal")),
        lvlText: rendering.markerTemplate ?? rendering.marker,
        start: rendering.levelStarts?.at(rendering.level) ?? level.start ?? 1,
        ...rendering.isLegal === undefined ? {} : { isLgl: rendering.isLegal },
        ...rendering.markerAlignment === undefined ? {} : { lvlJc: rendering.markerAlignment },
        ...rendering.markerSuffix === undefined ? {} : { suffix: rendering.markerSuffix },
        ...rendering.levelTabs === undefined ? {} : { pPr: { ...level.pPr, tabs: rendering.levelTabs } },
        ...rendering.markerFormatting === undefined ? {} : { rPr: rendering.markerFormatting }
      });
      if (rendering.markerAllCaps !== undefined || rendering.markerHidden !== undefined) {
        level.rPr = {
          ...level.rPr,
          ...rendering.markerAllCaps === undefined ? {} : { allCaps: rendering.markerAllCaps },
          ...rendering.markerHidden === undefined ? {} : { hidden: rendering.markerHidden }
        };
      }
    }
  }
  const numAllocator = createNumberingIdAllocator("num", numberingNumIdsTaken(destination));
  const abstractAllocator = createNumberingIdAllocator("abstract", (destination?.abstractNums ?? []).map(({ abstractNumId }) => abstractNumId));
  const nums = new Map(source.nums.map(({ numId }) => [numId, numAllocator.next()]));
  const abstracts = new Map(source.abstractNums.map(({ abstractNumId }) => [
    abstractNumId,
    abstractAllocator.next()
  ]));
  for (const paragraph of paragraphs) {
    const formats = [
      paragraph.formatting,
      ...(paragraph.propertyChanges ?? []).map((change) => change.previousFormatting)
    ];
    for (const formatting of formats) {
      if (formatting?.numPr?.kind !== "reference")
        continue;
      const numId = nums.get(formatting.numPr.numId);
      if (numId === undefined)
        return refuse("The clipboard list instance could not be imported.", INVALID_CLIPBOARD);
      formatting.numPr = paragraphNumberingReference({
        numId,
        ...formatting.numPr.ilvl === undefined ? {} : { ilvl: formatting.numPr.ilvl }
      });
    }
    if (paragraph.listRendering !== undefined) {
      const numId = nums.get(paragraph.listRendering.numId);
      if (numId !== undefined)
        paragraph.listRendering.numId = numId;
      const abstractId = paragraph.listRendering.abstractNumId;
      if (abstractId !== undefined) {
        const abstractNumId = abstracts.get(abstractId);
        if (abstractNumId !== undefined)
          paragraph.listRendering.abstractNumId = abstractNumId;
      }
    }
  }
  const importedNums = [];
  for (const instance of source.nums) {
    const numId = nums.get(instance.numId);
    const abstractNumId = abstracts.get(instance.abstractNumId);
    if (numId === undefined || abstractNumId === undefined)
      return refuse("The clipboard numbering definition could not be imported.", INVALID_CLIPBOARD);
    const imported = { ...instance, numId, abstractNumId };
    for (const override of imported.levelOverrides ?? []) {
      if (override.lvl?.pStyle === undefined || styleIds === undefined)
        continue;
      const mapped = styleIds.get(override.lvl.pStyle);
      if (mapped === undefined)
        return refuse("A clipboard numbering style dependency could not be imported.", INVALID_CLIPBOARD);
      override.lvl.pStyle = mapped;
    }
    importedNums.push(imported);
  }
  const importedAbstracts = [];
  for (const definition of source.abstractNums) {
    const abstractNumId = abstracts.get(definition.abstractNumId);
    if (abstractNumId === undefined)
      return refuse("The clipboard numbering definition could not be imported.", INVALID_CLIPBOARD);
    const imported = { ...definition, abstractNumId };
    if (styleIds !== undefined) {
      if (imported.numStyleLink !== undefined) {
        const mapped = styleIds.get(imported.numStyleLink);
        if (mapped === undefined)
          return refuse("A clipboard numbering style dependency could not be imported.", INVALID_CLIPBOARD);
        imported.numStyleLink = mapped;
      }
      if (imported.styleLink !== undefined) {
        const mapped = styleIds.get(imported.styleLink);
        if (mapped === undefined)
          return refuse("A clipboard numbering style dependency could not be imported.", INVALID_CLIPBOARD);
        imported.styleLink = mapped;
      }
      for (const level of imported.levels) {
        if (level.pStyle === undefined)
          continue;
        const mapped = styleIds.get(level.pStyle);
        if (mapped === undefined)
          return refuse("A clipboard numbering style dependency could not be imported.", INVALID_CLIPBOARD);
        level.pStyle = mapped;
      }
    }
    importedAbstracts.push(imported);
  }
  return Result.ok({
    numbering: {
      ...destination,
      nums: [...destination?.nums ?? [], ...importedNums],
      abstractNums: [
        ...destination?.abstractNums ?? [],
        ...importedAbstracts
      ]
    },
    numIds: nums
  });
};
var withoutAnnotationMarkers = (paragraphs) => {
  for (const paragraph of paragraphs) {
    const marked = [];
    visitInlineContentSlots(paragraph, ({ content, index, item }) => {
      if (item.type === "commentRangeStart" || item.type === "commentRangeEnd" || item.type === "commentReference")
        marked.push({ content, index });
    });
    for (const { content, index } of marked.toReversed())
      content.splice(index, 1);
    const emptied = [];
    visitInlineContentSlots(paragraph, ({ content, index, item }) => {
      if (item.type !== "run")
        return;
      const kept = item.content.filter((child) => child.type !== "footnoteRef" && child.type !== "endnoteRef");
      if (kept.length === item.content.length)
        return;
      if (kept.length === 0)
        emptied.push({ content, index });
      else
        item.content = kept;
    });
    for (const { content, index } of emptied.toReversed())
      content.splice(index, 1);
  }
};
var clipboardAnnotations = ({
  paragraphs,
  source
}) => {
  const comments = new Set;
  const notes = new Set;
  for (const paragraph of paragraphs) {
    visitInlineContentSlots(paragraph, ({ item }) => {
      if (item.type === "commentRangeStart" || item.type === "commentRangeEnd" || item.type === "commentReference")
        comments.add(item.id);
    });
    visitParagraphRuns(paragraph, (run) => {
      for (const item of run.content)
        if (item.type === "footnoteRef" || item.type === "endnoteRef")
          notes.add(`${item.type === "footnoteRef" ? "footnote" : "endnote"}:${String(item.id)}`);
    });
  }
  if (comments.size === 0 && notes.size === 0)
    return Result.ok(undefined);
  if (source === undefined) {
    withoutAnnotationMarkers(paragraphs);
    return Result.ok(undefined);
  }
  const annotations = {
    notes: [
      ...source.package.footnotes ?? [],
      ...source.package.endnotes ?? []
    ].filter(({ type, id }) => notes.has(`${type}:${String(id)}`)),
    comments: (source.package.document.comments ?? []).filter(({ id }) => comments.has(id))
  };
  if (annotations.notes.length !== notes.size || annotations.comments.length !== comments.size)
    return refuse("A clipboard comment or note reference names none in the document it was copied from.", INVALID_CLIPBOARD);
  return Result.ok(annotations);
};
var relationshipIdsIn = (xml) => {
  const parsed = Result.try({
    try: () => parseXml(`<root>${xml}</root>`, OOXML_NAMESPACE_SCOPE),
    catch: () => new CanonicalSessionError({
      ground: INVALID_CLIPBOARD,
      reason: "refused",
      message: "The clipboard block markup is malformed."
    })
  });
  if (parsed.isErr())
    return parsed;
  const ids = [];
  const visit = (element) => {
    for (const name of Object.keys(element.attributes ?? {})) {
      const attribute = findAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, getLocalName(name));
      if (attribute !== null && attribute.name === name)
        ids.push(attribute.value);
    }
    for (const child of element.elements ?? [])
      visit(child);
  };
  visit(parsed.value);
  return Result.ok(ids);
};
var rangeHoldings = (doc, { from, to }) => {
  const relationshipIds = new Set;
  const markup = new Set;
  doc.nodesBetween(from, to, (node) => {
    const rId = node.attrs["rId"];
    if (node.type.name === "image" && typeof rId === "string")
      relationshipIds.add(rId);
    for (const value of Object.values(node.attrs))
      if (typeof value === "string" && value.startsWith("<"))
        markup.add(value);
    return true;
  });
  return { relationshipIds, markup };
};
var anchorsLeftBare = (slice) => {
  const anchors = new Set;
  const held = new Set;
  slice.content.descendants((node) => {
    if (node.type.name === "textBoxAnchor")
      anchors.add(expectTextBoxAnchorAttrs(node).anchorId);
    else if (node.type.name === "textBox")
      held.add(expectTextBoxAttrs(node)._docxAnchorId);
  });
  for (const anchorId of held)
    if (anchorId !== undefined)
      anchors.delete(anchorId);
  return anchors;
};
var textBoxesLeftOut = (doc, slice) => {
  const boxes = new Map;
  const anchors = anchorsLeftBare(slice);
  if (anchors.size === 0)
    return boxes;
  doc.descendants((node) => {
    if (boxes.size === anchors.size)
      return false;
    if (node.type.name !== "textBox")
      return !node.isTextblock;
    const anchorId = expectTextBoxAttrs(node)._docxAnchorId;
    if (anchorId === undefined || !anchors.has(anchorId))
      return true;
    boxes.set(anchorId, node);
    return false;
  });
  return boxes;
};
var canonicalCopy = ({
  doc,
  selection
}) => {
  const { from, to } = rangeAcrossGroupDrawings(doc, selection);
  const slice = from === selection.from && to === selection.to ? selection.content() : doc.slice(from, to, true);
  const textBoxes = textBoxesLeftOut(doc, slice);
  for (const [anchorId, box] of textBoxes)
    if (!expectTextBoxAttrs(box)._docxGroupChild)
      textBoxes.delete(anchorId);
  return { slice, textBoxes };
};
var canonicalCopyContent = ({
  slice,
  textBoxes
}) => slice.content.append(Fragment.from([...textBoxes.values()]));
var CLIPBOARD_IMAGE_DATA_URL = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/u;
var MAX_CLIPBOARD_IMAGE_PAYLOAD = Math.ceil(MAX_CLIPBOARD_IMAGE_BYTES * 4 / 3);
var importablePictureSource = (src) => {
  if (/^https?:\/\//u.test(src))
    return true;
  const payload = CLIPBOARD_IMAGE_DATA_URL.exec(src)?.at(2);
  return payload !== undefined && payload.length <= MAX_CLIPBOARD_IMAGE_PAYLOAD;
};
var WORDPROCESSING_NAMESPACE = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
var UNWRITABLE_TEXT = /[\u0000-\u0008\u000B-\u001F\uFFFE\uFFFF]/gu;
var textParagraph = (text) => {
  const content = [];
  for (const [index, part] of text.replaceAll(UNWRITABLE_TEXT, "").split("\t").entries()) {
    if (index > 0)
      content.push({ type: "tab" });
    if (part.length > 0)
      content.push({ type: "text", text: part });
  }
  return {
    type: "paragraph",
    content: content.length === 0 ? [] : [{ type: "run", content }]
  };
};
var keptBlockTexts = (xml, readerText) => {
  if (readerText !== undefined)
    return readerText.split(/\r\n|\r|\n/u).filter((line) => line.trim().length > 0);
  const parsed = Result.try(() => parseXml(`<root>${xml}</root>`, OOXML_NAMESPACE_SCOPE));
  if (parsed.isErr())
    return [];
  const texts = [];
  const isWord = (element, name) => getLocalName(element.name ?? "") === name && getNamespaceUri(element) === WORDPROCESSING_NAMESPACE;
  const childrenOf = (element) => (element.elements ?? []).flatMap((child) => {
    if (getLocalName(child.name ?? "") !== "AlternateContent" || getNamespaceUri(child) !== NAMESPACES.mc)
      return [child];
    const branch = selectAlternateContentBranch(child);
    return branch === undefined ? [] : childrenOf(branch);
  });
  const textOf = (element) => childrenOf(element).map((child) => {
    if (isWord(child, "t"))
      return getTextContent(child);
    if (isWord(child, "tab"))
      return "\t";
    if (isWord(child, "del") || isWord(child, "moveFrom"))
      return "";
    return textOf(child);
  }).join("");
  const visit = (element) => {
    for (const child of childrenOf(element)) {
      if (isWord(child, "p")) {
        texts.push(textOf(child));
        continue;
      }
      visit(child);
    }
  };
  visit(parsed.value);
  return texts.some((text) => text.trim().length > 0) ? texts : [];
};
var withoutEmptiedRuns = (paragraph, emptied) => {
  const shrunk = new Set;
  const leftEmpty = (item) => {
    if (item.type === "run")
      return emptied.has(item) && item.content.length === 0;
    let empty = false;
    withInlineContentRewritten(item, (children) => {
      empty = children.length === 0 && shrunk.has(children);
      return children;
    });
    return empty;
  };
  for (;; ) {
    const removed = [];
    visitInlineContentSlots(paragraph, (slot) => {
      if (leftEmpty(slot.item))
        removed.push(slot);
    });
    if (removed.length === 0)
      return;
    for (const { content, index } of removed.toReversed()) {
      content.splice(index, 1);
      shrunk.add(content);
    }
  }
};
var imageNodesIn = (slice) => {
  const images = [];
  slice.content.descendants((node) => {
    if (node.type.name === "image")
      images.push(node);
  });
  return images;
};
var withCopiedPictures = ({
  pasted,
  copied
}) => {
  const images = imageNodesIn(copied);
  const read = imageNodesIn(pasted);
  if (images.length !== read.length || images.some(({ attrs }, index) => attrs["src"] !== read[index]?.attrs["src"]))
    return pasted;
  let index = 0;
  const restore = (fragment) => {
    const nodes = [];
    fragment.forEach((node) => {
      if (node.type.name !== "image") {
        nodes.push(node.isLeaf ? node : node.copy(restore(node.content)));
        return;
      }
      const image = images[index++] ?? panic("A copied picture is missing.");
      nodes.push(node.type.create(image.attrs, null, node.marks));
    });
    return Fragment.from(nodes);
  };
  return new Slice(restore(pasted.content), pasted.openStart, pasted.openEnd);
};
var isSamePackage = (source, destination) => source?.originalBuffer !== undefined && source.originalBuffer === destination.originalBuffer;
var CANONICAL_PASTE_WARNING_CODES = {
  keptMarkupAsPicture: "kept-markup-as-picture",
  keptMarkupAsText: "kept-markup-as-text",
  keptMarkupDropped: "kept-markup-dropped"
};
var prepareCanonicalPaste = ({
  session,
  state,
  slice: received,
  plain = false,
  moveTarget: dropTarget,
  pasteTarget: requestedTarget,
  sourceDocument,
  sourceCopy,
  sourceParts,
  sourceStory = OP_STORIES.MAIN,
  story = OP_STORIES.MAIN,
  moveSource
}) => {
  if (session.isComposing)
    return refuse("Composition must finish before using the clipboard.", {
      condition: CANONICAL_CONDITION.composing
    });
  const pasteTarget = requestedTarget === undefined ? undefined : outsideGroupDrawing(state.doc, requestedTarget);
  const moveTarget = dropTarget === undefined ? undefined : outsideGroupDrawing(state.doc, dropTarget);
  if (moveSource !== undefined) {
    const across = rangeAcrossGroupDrawings(state.doc, moveSource);
    if (across.from !== moveSource.from || across.to !== moveSource.to)
      panic("A move must take the group drawings it holds part of whole.");
  }
  if (moveTarget !== undefined && moveSource !== undefined && moveTarget >= moveSource.from && moveTarget <= moveSource.to)
    return Result.err(new CanonicalSessionError({
      ground: INVALID_CLIPBOARD,
      message: "The drop lands inside the dragged content.",
      reason: "noChange"
    }));
  const destination = readModel(session.document);
  const samePackage = isSamePackage(sourceDocument, destination);
  const copied = samePackage && sourceCopy !== undefined ? withCopiedPictures({ pasted: received, copied: sourceCopy.slice }) : received;
  if (copied.content.size === 0)
    return Result.err(new CanonicalSessionError({
      ground: INVALID_CLIPBOARD,
      message: "The clipboard contains no content.",
      reason: "noChange"
    }));
  const closed = withClosedTableEdges(copied);
  if (closed === undefined)
    return refuse("The clipboard table holds no cells.", INVALID_CLIPBOARD);
  const slice = withClosedTableEdges(withOpenContainersUnwrapped(closed));
  if (slice === undefined)
    return refuse("The clipboard table holds no cells.", INVALID_CLIPBOARD);
  const textBoxes = new Map;
  if (moveTarget !== undefined)
    for (const [anchorId, box] of textBoxesLeftOut(state.doc, slice))
      textBoxes.set(anchorId, box);
  else if (sourceCopy !== undefined && sourceCopy.textBoxes.size > 0) {
    const held = groupDrawingAnchorIdsIn(slice.content);
    for (const anchorId of anchorsLeftBare(slice)) {
      const box = held.has(anchorId) ? sourceCopy.textBoxes.get(anchorId) : undefined;
      if (box !== undefined)
        textBoxes.set(anchorId, box);
    }
  }
  if (slice.openStart > 1 || slice.openEnd > 1)
    return refuse("Clipboard tables and nested block containers require canonical table editing.", UNPLACED_BLOCK);
  const paragraphType = state.schema.nodes["paragraph"];
  if (paragraphType === undefined)
    return refuse("Clipboard input requires a paragraph schema.", {
      condition: CANONICAL_CONDITION.internal
    });
  let inline = true;
  let blocksOnly = true;
  slice.content.forEach((node) => {
    inline &&= node.isInline;
    blocksOnly &&= node.isBlock;
  });
  if (!inline && !blocksOnly)
    return refuse("Clipboard tables and embedded blocks require canonical table editing.", UNPLACED_BLOCK);
  const importedSlice = inline ? new Slice(Fragment.from(paragraphType.create(null, slice.content)), 1, 1) : slice;
  const convertedBlocks = Result.try({
    try: () => proseDocToBlocks(state.schema.topNodeType.create(null, importedSlice.content.append(Fragment.from([...textBoxes.values()]))), []),
    catch: (cause) => new CanonicalSessionError({
      ground: INVALID_CLIPBOARD,
      reason: "refused",
      message: `Clipboard normalization failed: ${cause instanceof Error ? cause.message : String(cause)}`
    })
  });
  if (convertedBlocks.isErr())
    return convertedBlocks;
  const blocks = [];
  for (const converted of convertedBlocks.value) {
    const block = pastedBlockOf(converted);
    if (block === undefined)
      continue;
    const clone = cloneClipboardBlock(block);
    if (clipboardParagraphs(clone) === undefined)
      return refuse("The clipboard contains an unsupported block.", UNPLACED_BLOCK);
    blocks.push(clone);
  }
  if (blocks.length === 0)
    return Result.err(new CanonicalSessionError({
      ground: INVALID_CLIPBOARD,
      message: "The clipboard contains no content.",
      reason: "noChange"
    }));
  const places = blocks.flatMap((block, index) => clipboardParagraphs(block, (next) => {
    blocks[index] = next;
  }) ?? []);
  const paragraphs = places.map(({ paragraph }) => paragraph);
  const tables = clipboardTables(blocks);
  if (moveTarget === undefined && (plain || sourceDocument === undefined)) {
    flattenClipboardStyleReferences(paragraphs);
    for (const table of tables)
      delete table.formatting?.styleId;
  }
  const overCells = state.selection instanceof CellSelection && pasteTarget === undefined && moveSource === undefined && moveTarget === undefined;
  if (state.selection instanceof CellSelection && !overCells)
    return refuse("Pasting over selected cells requires a per-cell paste operation.", INVALID_CLIPBOARD);
  const selected = overCells ? state.selection : canonicalSelectionRange(state);
  const selectionRange = rangeAcrossGroupDrawings(state.doc, selected);
  const projected = session.projectStory(story);
  if (projected.isErr())
    return projected;
  const projection = projected.value;
  const from = overCells ? Result.ok(undefined) : projection.addressAt(pasteTarget ?? moveSource?.from ?? selectionRange.from);
  if (from.isErr())
    return from;
  const to = overCells ? Result.ok(undefined) : projection.addressAt(pasteTarget ?? moveSource?.to ?? selectionRange.to);
  if (to.isErr())
    return to;
  const named = moveTarget === undefined ? clipboardAnnotations({ paragraphs, source: sourceDocument }) : Result.ok(undefined);
  if (named.isErr())
    return named;
  const annotations = named.value === undefined ? undefined : {
    notes: structuredClone([...named.value.notes]),
    comments: structuredClone([...named.value.comments])
  };
  const annotationBodies = [];
  for (const note of annotations?.notes ?? [])
    for (const [index, block] of note.content.entries())
      if (block.type === "paragraph")
        annotationBodies.push({
          paragraph: block,
          replace: (next) => {
            note.content[index] = next;
          }
        });
  for (const comment of annotations?.comments ?? [])
    for (const [index, paragraph] of comment.content.entries())
      annotationBodies.push({
        paragraph,
        replace: (next) => {
          comment.content[index] = next;
        }
      });
  const annotationParagraphs = annotationBodies.map(({ paragraph }) => paragraph);
  let styles = destination.package.styles;
  let styleIds;
  let extraIds;
  if (sourceDocument !== undefined && moveTarget === undefined && !plain) {
    const importedStyles = importClipboardStyles({
      destination,
      source: sourceDocument,
      paragraphs,
      annotationParagraphs,
      tableStyleIds: tables.flatMap(({ formatting }) => formatting?.styleId === undefined ? [] : [formatting.styleId])
    });
    if (importedStyles.isErr()) {
      const { reason, message } = importedStyles.error;
      return refuse(message, groundForDocumentOpRefusal(reason));
    }
    styles = importedStyles.value.styles;
    for (const [index, place] of places.entries()) {
      const imported = importedStyles.value.paragraphs[index] ?? panic("An imported clipboard paragraph is missing.");
      place.replace(imported);
      paragraphs[index] = imported;
    }
    for (const [offset, body] of annotationBodies.entries()) {
      const imported = importedStyles.value.annotationParagraphs[offset] ?? panic("An imported copied note or comment paragraph is missing.");
      body.replace(imported);
      annotationParagraphs[offset] = imported;
    }
    styleIds = importedStyles.value.styleIds;
    extraIds = importedStyles.value.numberingIds;
    for (const { formatting } of tables)
      if (formatting?.styleId !== undefined)
        formatting.styleId = importedStyles.value.styleIds.get(formatting.styleId) ?? panic("An imported table style has no destination identity.");
  }
  const sourceNumbering = sourceDocument?.package.numbering ?? completeNumberingForDoc(undefined, state.schema.topNodeType.create(null, importedSlice.content));
  const importedNumbering = importNumbering({
    destination: destination.package.numbering,
    source: sourceNumbering,
    paragraphs: [...paragraphs, ...annotationParagraphs],
    mode: moveTarget === undefined ? "copy" : "move",
    sourceKind: sourceDocument === undefined ? "normalizedSlice" : "package",
    ...extraIds === undefined ? {} : { extraIds },
    ...styleIds === undefined ? {} : { styleIds }
  });
  if (importedNumbering.isErr())
    return importedNumbering;
  const numbering = importedNumbering.value.numbering;
  if (styles !== undefined && styleIds !== undefined) {
    const importedStyleIds = new Set(styleIds.values());
    for (const style of styles.styles) {
      if (!importedStyleIds.has(style.styleId) || style.pPr?.numPr?.kind !== "reference")
        continue;
      const numId = importedNumbering.value.numIds.get(style.pPr.numPr.numId);
      if (numId === undefined)
        return refuse("A clipboard style numbering dependency could not be imported.", INVALID_CLIPBOARD);
      style.pPr.numPr = paragraphNumberingReference({
        numId,
        ...style.pPr.numPr.ilvl === undefined ? {} : { ilvl: style.pPr.numPr.ilvl }
      });
    }
  }
  const relationships = new Map(destination.package.relationships);
  const media = new Map(destination.package.media);
  const copiedParts = new Map(destination.package.copiedParts);
  const annotationRelationships = new Map(destination.package.annotationRelationships);
  const changedAnnotationParts = new Set;
  let importedResource = false;
  let copiedPart = false;
  let imageIndex = 1;
  let relationshipIndex = 1;
  const heldRelationshipId = (id) => relationships.has(id) || [...annotationRelationships.values()].some((held) => held.has(id));
  const freshRelationshipId = () => {
    while (heldRelationshipId(`rId${relationshipIndex}`))
      relationshipIndex += 1;
    return `rId${relationshipIndex++}`;
  };
  let sourceRelationships = sourceStory === OP_STORIES.MAIN ? sourceDocument?.package.relationships : undefined;
  const warnings = [];
  const emptiedByOmission = new Set;
  const importExternalLink = (href, previousId) => {
    const source = previousId === undefined ? undefined : sourceRelationships?.get(previousId);
    let target = href;
    if (target === undefined || target.length === 0)
      target = source?.targetMode === "External" ? source.target : undefined;
    if (target === undefined || target.length === 0)
      return refuse("The clipboard hyperlink has no resolved target.", INVALID_CLIPBOARD);
    const id = freshRelationshipId();
    relationships.set(id, {
      id,
      type: HYPERLINK_RELATIONSHIP,
      target,
      targetMode: "External"
    });
    importedResource = true;
    return Result.ok({ id, href: target });
  };
  const importCapturedLinks = (xml, remapped) => {
    const parsed = Result.try({
      try: () => parseXml(xml, OOXML_NAMESPACE_SCOPE),
      catch: () => new CanonicalSessionError({
        ground: INVALID_CLIPBOARD,
        reason: "refused",
        message: "The clipboard hyperlink metadata is malformed."
      })
    });
    if (parsed.isErr())
      return parsed;
    const visit = (element) => {
      for (const name of Object.keys(element.attributes ?? {})) {
        const attribute = findAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, getLocalName(name));
        if (attribute === null || attribute.name !== name)
          continue;
        if (getLocalName(name) !== "id")
          return refuse("Clipboard hyperlink metadata references an unsupported package part.", INVALID_CLIPBOARD);
        let id = remapped.get(attribute.value);
        if (id === undefined) {
          const imported = importExternalLink(undefined, attribute.value);
          if (imported.isErr())
            return imported;
          id = imported.value.id;
          remapped.set(attribute.value, id);
        }
        if (element.attributes !== undefined)
          element.attributes[name] = id;
      }
      for (const child of element.elements ?? []) {
        const result = visit(child);
        if (result.isErr())
          return result;
      }
      return Result.ok(undefined);
    };
    const imported = visit(parsed.value);
    if (imported.isErr())
      return imported;
    return Result.ok((parsed.value.elements ?? []).map(captureVerbatimXml).join(""));
  };
  let drawingIdentities;
  const moved = moveTarget === undefined ? undefined : rangeHoldings(state.doc, moveSource ?? selectionRange);
  const importResources = (paragraph) => {
    if (moveTarget === undefined) {
      const links = [];
      visitInlineContentSlots(paragraph, ({ item }) => {
        if (item.type === "hyperlink")
          links.push(item);
      });
      for (const link of links) {
        if (link.anchor !== undefined) {
          delete link.rId;
          continue;
        }
        const imported = importExternalLink(link.href, link.rId);
        if (imported.isErr())
          return imported;
        link.href = imported.value.href;
        link.rId = imported.value.id;
      }
    }
    const runs = [];
    visitParagraphRuns(paragraph, (run) => runs.push(run));
    const emptied = new Set;
    for (const item of runs) {
      if (plain)
        item.formatting = marksToTextFormatting(state.storedMarks ?? state.doc.resolve(pasteTarget ?? moveSource?.from ?? selectionRange.from).marks());
      const dropped = [];
      for (const [index, original] of item.content.entries()) {
        if (original.type !== "drawing")
          continue;
        let child;
        if (original.rawXmlMode !== undefined || keepsMarkup(original)) {
          const kept = replaysUnresolved(original) ? Result.ok(undefined) : keptDrawing(original);
          if (kept.isErr())
            return kept;
          if (kept.value !== undefined) {
            item.content[index] = kept.value;
            continue;
          }
          const xml = original.rawXml ?? "";
          if (!hasPictureBytes(original.image)) {
            warn(CANONICAL_PASTE_WARNING_CODES.keptMarkupDropped, xml);
            dropped.push(index);
            continue;
          }
          warn(CANONICAL_PASTE_WARNING_CODES.keptMarkupAsPicture, xml);
          child = { type: "drawing", image: original.image };
          item.content[index] = child;
        } else
          child = original;
        if (withinDocument)
          withoutUnresolvedLinks(child.image);
        delete child.rawXml;
        delete child.rawImageFingerprint;
        const image = child.image;
        delete image.id;
        if (moveTarget === undefined && (image.hlinkRId !== undefined || image.hlinkHref !== undefined)) {
          const previousId = image.hlinkRId;
          const imported = importExternalLink(image.hlinkHref, previousId);
          if (imported.isErr())
            return imported;
          image.hlinkHref = imported.value.href;
          image.hlinkRId = imported.value.id;
          const remapped = new Map;
          if (previousId !== undefined)
            remapped.set(previousId, imported.value.id);
          if (image.hlinkClickSource !== undefined) {
            const rebound = importCapturedLinks(image.hlinkClickSource.xml, remapped);
            if (rebound.isErr())
              return rebound;
            image.hlinkClickSource = {
              xml: rebound.value,
              rId: imported.value.id
            };
          }
          if (image.hlinkHoverXml !== undefined) {
            const rebound = importCapturedLinks(image.hlinkHoverXml, remapped);
            if (rebound.isErr())
              return rebound;
            image.hlinkHoverXml = rebound.value;
          }
        } else if (moveTarget === undefined && image.hlinkHoverXml !== undefined) {
          const rebound = importCapturedLinks(image.hlinkHoverXml, new Map);
          if (rebound.isErr())
            return rebound;
          image.hlinkHoverXml = rebound.value;
        }
        if (moved !== undefined && image.rId !== undefined && moved.relationshipIds.has(image.rId))
          continue;
        const relationship = image.rId === undefined ? undefined : relationships.get(image.rId);
        const ownedPath = relationship?.target.startsWith("/") ? relationship.target.slice(1) : `word/${relationship?.target ?? ""}`;
        const ownedMedia = relationship === undefined || sourceRelationships === undefined ? undefined : media.get(ownedPath);
        if (relationship !== undefined && ownedMedia !== undefined && (moveTarget !== undefined || image.src !== undefined && ownedMedia.dataUrl === image.src)) {
          if (moveTarget !== undefined || scope.part === undefined)
            continue;
          const id = freshRelationshipId();
          const relationshipId = relationshipIdOf(id) ?? panic("A fresh relationship id names nothing.");
          relationships.set(id, { ...relationship, id });
          image.rId = relationshipId;
          importedResource = true;
          continue;
        }
        const sourceRelationship = image.rId === undefined ? undefined : sourceRelationships?.get(image.rId);
        const sourcePath = sourceRelationship?.target.startsWith("/") ? sourceRelationship.target.slice(1) : `word/${sourceRelationship?.target ?? ""}`;
        const sourceMedia = sourceDocument?.package.media?.get(sourcePath);
        if (sourceMedia !== undefined && sourceMedia.data.byteLength > MAX_CLIPBOARD_IMAGE_BYTES)
          return refuse("The clipboard image exceeds the import size limit.", INVALID_CLIPBOARD);
        const src = image.src ?? (sourceMedia === undefined ? undefined : bytesToDataUrl(new Uint8Array(sourceMedia.data), sourceMedia.mimeType)) ?? (sourceRelationship?.targetMode === "External" ? sourceRelationship.target : undefined);
        if (src === undefined)
          return refuse("The clipboard image has no source bytes or URL.", INVALID_CLIPBOARD);
        image.src = src;
        const id = freshRelationshipId();
        const data = CLIPBOARD_IMAGE_DATA_URL.exec(src);
        if (data !== null) {
          const mimeType = data.at(1);
          const payload = data.at(2);
          if (mimeType === undefined || payload === undefined)
            return refuse("The clipboard image data is malformed.", INVALID_CLIPBOARD);
          if (payload.length > MAX_CLIPBOARD_IMAGE_PAYLOAD)
            return refuse("The clipboard image exceeds the import size limit.", INVALID_CLIPBOARD);
          const decoded = Result.try({
            try: () => base64ToBytes(payload),
            catch: () => new CanonicalSessionError({
              ground: INVALID_CLIPBOARD,
              message: "The clipboard image data is malformed.",
              reason: "refused"
            })
          });
          if (decoded.isErr())
            return decoded;
          const extension = imageExtensionOf(mimeType);
          if (extension === undefined)
            return refuse("The clipboard image type has no package extension.", INVALID_CLIPBOARD);
          const staged = new Set([...copiedParts.keys()].map((path) => path.toLowerCase()));
          const taken = (path) => media.has(path) || staged.has(path.toLowerCase());
          while (taken(`word/media/clipboard${imageIndex}.${extension}`))
            imageIndex += 1;
          const path = `word/media/clipboard${imageIndex++}.${extension}`;
          media.set(path, {
            path,
            mimeType,
            data: decoded.value.buffer,
            dataUrl: src
          });
          relationships.set(id, {
            id,
            type: IMAGE_RELATIONSHIP,
            target: path.slice(5)
          });
        } else if (/^https?:\/\//u.test(src)) {
          relationships.set(id, {
            id,
            type: IMAGE_RELATIONSHIP,
            target: src,
            targetMode: "External"
          });
        } else
          return refuse("Clipboard images require image bytes or an HTTP image URL.", INVALID_CLIPBOARD);
        const relationshipId = relationshipIdOf(id);
        if (relationshipId === undefined)
          return refuse("The clipboard image relationship id is invalid.", INVALID_CLIPBOARD);
        image.rId = relationshipId;
        delete image.id;
        importedResource = true;
      }
      for (const index of dropped.toReversed())
        item.content.splice(index, 1);
      if (dropped.length > 0)
        emptied.add(item);
    }
    withoutEmptiedRuns(paragraph, emptied);
    if (emptied.size > 0 && paragraph.content.length === 0)
      emptiedByOmission.add(paragraph);
    return Result.ok(undefined);
  };
  const copiedPaths = new Map;
  const copierOf = ({
    origin,
    into,
    sourcePart,
    destinationPart
  }) => {
    if (sourceDocument === undefined || origin === undefined || sourcePart === undefined || destinationPart === undefined)
      return;
    const parts = sourceParts?.source === sourceDocument ? sourceParts : { source: sourceDocument, parts: new Map };
    return createPartCopier({
      parts,
      sourceRelationships: origin,
      sourcePart,
      destination,
      relationships: into,
      destinationPart,
      copiedParts,
      stagedMedia: media,
      freshRelationshipId,
      copiedPaths
    });
  };
  const ownParts = new Set;
  const partRelationships = (part) => {
    const held = annotationRelationships.get(part);
    if (held !== undefined && ownParts.has(part))
      return held;
    const into = new Map(held);
    annotationRelationships.set(part, into);
    ownParts.add(part);
    return into;
  };
  const copiedFrom = sourceDocument === undefined ? undefined : storyRelationshipsOf(sourceDocument, sourceStory);
  const relationshipsInto = (part) => {
    const seeded = !annotationRelationships.has(part) && !isHeaderFooterRelationshipsKey(part);
    const into = partRelationships(part);
    if (seeded) {
      for (const [id, relationship] of relationships)
        if (!into.has(id))
          into.set(id, relationship);
    }
    return into;
  };
  const landingPart = storyRelationshipsKey(story);
  const landing = landingPart === undefined ? relationships : relationshipsInto(landingPart);
  const landingPath = storyPartPath(destination, story);
  let scope = {
    ...landingPart === undefined ? {} : { part: landingPart },
    source: copiedFrom?.relationships,
    sourcePart: copiedFrom?.partPath,
    destination: landing,
    destinationPart: landingPath,
    copier: copierOf({
      origin: copiedFrom?.relationships,
      into: landing,
      sourcePart: copiedFrom?.partPath,
      destinationPart: landingPath
    })
  };
  const annotationScopes = new Map;
  const annotationScope = (part) => {
    const held = annotationScopes.get(part);
    if (held !== undefined)
      return held;
    const origin = sourceDocument === undefined ? undefined : partRelationshipsOf(sourceDocument, part);
    const into = relationshipsInto(part);
    const path = `word/${part}.xml`;
    const created = {
      part,
      source: origin,
      sourcePart: path,
      destination: into,
      destinationPart: path,
      copier: copierOf({
        origin,
        into,
        sourcePart: path,
        destinationPart: path
      })
    };
    annotationScopes.set(part, created);
    return created;
  };
  const resolvesInPlace = (ids) => samePackage && ids.every((id) => sameRelationship({ relationship: scope.source?.get(id), part: scope.sourcePart }, {
    relationship: scope.destination.get(id),
    part: scope.destinationPart
  }));
  const withinDocument = moveTarget !== undefined || samePackage;
  const heldAtSource = (id) => (moveTarget === undefined ? scope.source : scope.destination)?.has(id) === true;
  const resolvesAtSource = (xml) => relationshipIdsIn(xml).map((ids) => ids.every(heldAtSource)).unwrapOr(false);
  const replaysUnresolved = (drawing) => withinDocument && drawing.rawXmlMode === undefined && drawing.rawXml !== undefined && !resolvesAtSource(drawing.rawXml);
  const withoutUnresolvedLinks = (image) => {
    const { hlinkRId: target, hlinkClickSource: click } = image;
    if (image.hlinkHref === undefined && (target !== undefined && !heldAtSource(target) || click !== undefined && !resolvesAtSource(click.xml))) {
      delete image.hlinkRId;
      delete image.hlinkClickSource;
    }
    if (image.hlinkHoverXml !== undefined && !resolvesAtSource(image.hlinkHoverXml))
      delete image.hlinkHoverXml;
  };
  const keepsMarkup = (drawing) => embedsObject(drawing) || withinDocument && drawing.rawXml !== undefined;
  const embedsObject = (drawing) => {
    const xml = drawing.rawXml;
    if (xml === undefined)
      return false;
    const referenced = relationshipIdsIn(xml);
    if (referenced.isErr())
      return false;
    const own = new Set([drawing.image.rId, drawing.image.hlinkRId]);
    return !referenced.value.every((id) => own.has(id));
  };
  const hasPictureBytes = (image) => {
    if (moved !== undefined && image.rId !== undefined)
      return true;
    if (image.src !== undefined)
      return importablePictureSource(image.src);
    const relationship = image.rId === undefined ? undefined : sourceRelationships?.get(image.rId);
    if (relationship === undefined)
      return false;
    if (relationship.targetMode === "External")
      return importablePictureSource(relationship.target);
    const path = relationship.target.startsWith("/") ? relationship.target.slice(1) : `word/${relationship.target}`;
    const picture = sourceDocument?.package.media?.get(path);
    return picture !== undefined && picture.data.byteLength <= MAX_CLIPBOARD_IMAGE_BYTES;
  };
  const warn = (code, xml) => {
    warnings.push({
      code,
      part: scope.part ?? "document",
      element: /^<(?<name>[^\s/>]+)/u.exec(xml)?.groups?.["name"] ?? ""
    });
  };
  const keptMarkupPlaced = (xml) => {
    const unchanged = Result.ok({ xml, ids: new Map });
    const referenced = relationshipIdsIn(xml);
    if (referenced.isErr())
      return referenced;
    if (referenced.value.length === 0 || moved?.markup.has(xml) === true)
      return unchanged;
    if (resolvesInPlace(referenced.value))
      return unchanged;
    if (scope.copier === undefined)
      return Result.ok(undefined);
    const copies = scope.copier.copy(referenced.value);
    if (copies.isErr())
      return copies.error.type === "unresolved" ? refuse("Copied markup names a relationship its package does not hold.", INVALID_CLIPBOARD) : Result.ok(undefined);
    const renamed = withRelationshipIds(xml, copies.value);
    if (renamed === undefined)
      return refuse("The clipboard block markup is malformed.", INVALID_CLIPBOARD);
    if (scope.part === undefined)
      importedResource = true;
    else
      changedAnnotationParts.add(scope.part);
    copiedPart = true;
    return Result.ok({ xml: renamed, ids: copies.value });
  };
  const keptDrawing = (drawing) => {
    const placed = keptMarkupPlaced(drawing.rawXml ?? "");
    if (placed.isErr())
      return placed;
    if (placed.value === undefined)
      return Result.ok(undefined);
    const kept = structuredClone(drawing);
    const { ids } = placed.value;
    if (ids.size > 0) {
      const image = kept.image;
      const current = kept.rawXmlMode !== DRAWING_RAW_XML_MODES.PRESERVE_ONLY && kept.rawImageFingerprint === imageRawXmlFingerprint(image);
      kept.rawXml = placed.value.xml;
      const pictureId = image.rId === undefined ? undefined : ids.get(image.rId);
      const rId = pictureId === undefined ? undefined : relationshipIdOf(pictureId);
      if (rId !== undefined)
        image.rId = rId;
      const hlinkRId = image.hlinkRId === undefined ? undefined : ids.get(image.hlinkRId);
      if (hlinkRId !== undefined)
        image.hlinkRId = hlinkRId;
      if (image.hlinkClickSource !== undefined) {
        const source = image.hlinkClickSource;
        source.xml = withRelationshipIds(source.xml, ids) ?? source.xml;
        const sourceRId = source.rId === undefined ? undefined : ids.get(source.rId);
        if (sourceRId !== undefined)
          source.rId = sourceRId;
      }
      if (image.hlinkHoverXml !== undefined)
        image.hlinkHoverXml = withRelationshipIds(image.hlinkHoverXml, ids) ?? image.hlinkHoverXml;
      if (current)
        kept.rawImageFingerprint = imageRawXmlFingerprint(image);
    }
    if (moveTarget !== undefined && session.editingMode === "editing")
      return Result.ok(kept);
    drawingIdentities ??= packageDrawingIdentities(destination.package);
    return Result.ok(withFreshDrawingIdentity(kept, drawingIdentities));
  };
  const keptBlockPlaced = (xml, readerText) => {
    const placed = keptMarkupPlaced(xml);
    if (placed.isErr())
      return placed;
    if (placed.value !== undefined)
      return Result.ok({ xml: placed.value.xml });
    const texts = keptBlockTexts(xml, readerText);
    warn(texts.length === 0 ? CANONICAL_PASTE_WARNING_CODES.keptMarkupDropped : CANONICAL_PASTE_WARNING_CODES.keptMarkupAsText, xml);
    return Result.ok(texts.map(textParagraph));
  };
  const placeKeptBlocks = (container) => {
    for (let index = container.length - 1;index >= 0; index -= 1) {
      const block = container[index];
      if (block === undefined)
        continue;
      if (block.type === "preservedBlock") {
        const placed = keptBlockPlaced(block.xml, block.readerText);
        if (placed.isErr())
          return placed;
        if (Array.isArray(placed.value))
          container.splice(index, 1, ...placed.value);
        else
          block.xml = placed.value.xml;
        continue;
      }
      const inner = [];
      if (block.type === "table")
        for (const row of block.rows)
          for (const cell of row.cells)
            inner.push(cell.content);
      if (block.type === "blockSdt" || block.type === "blockCustomXml")
        inner.push(block.content);
      for (const content of inner) {
        const placedInner = placeKeptBlocks(content);
        if (placedInner.isErr())
          return placedInner;
        if (content.length === 0)
          content.push(textParagraph(""));
      }
    }
    return Result.ok(undefined);
  };
  for (const paragraph of paragraphs) {
    const imported = importResources(paragraph);
    if (imported.isErr())
      return imported;
  }
  for (let index = blocks.length - 1;index >= 0; index -= 1) {
    const block = blocks[index];
    if (block === undefined)
      continue;
    if (block.type !== "preservedBlock") {
      const placedInner = placeKeptBlocks([block]);
      if (placedInner.isErr())
        return placedInner;
      continue;
    }
    const placed = keptBlockPlaced(block.xml, block.readerText);
    if (placed.isErr())
      return placed;
    if (Array.isArray(placed.value))
      blocks.splice(index, 1, ...placed.value);
    else
      block.xml = placed.value.xml;
  }
  if (blocks.every((block) => block.type === "paragraph" && emptiedByOmission.has(block)))
    return Result.err(Object.assign(new CanonicalSessionError({
      ground: INVALID_CLIPBOARD,
      message: "The clipboard contains no content the document can hold.",
      reason: "noChange"
    }), { warnings }));
  sourceRelationships = undefined;
  for (const note of annotations?.notes ?? []) {
    scope = annotationScope(note.type === "footnote" ? "footnotes" : "endnotes");
    for (const paragraph of nestedParagraphs(note.content)) {
      const imported = importResources(paragraph);
      if (imported.isErr())
        return imported;
    }
    const placed = placeKeptBlocks(note.content);
    if (placed.isErr())
      return placed;
    if (note.content.length === 0)
      note.content.push(textParagraph(""));
  }
  for (const comment of annotations?.comments ?? []) {
    scope = annotationScope("comments");
    for (const paragraph of comment.content) {
      const imported = importResources(paragraph);
      if (imported.isErr())
        return imported;
    }
    const children = comment.preserved?.children ?? [];
    const keptChildren = [];
    let inserted = 0;
    for (const child of children) {
      const placed = keptBlockPlaced(child.xml, undefined);
      if (placed.isErr())
        return placed;
      const at = child.index + inserted;
      if (Array.isArray(placed.value)) {
        comment.content.splice(at, 0, ...placed.value);
        inserted += placed.value.length;
        continue;
      }
      keptChildren.push({ ...child, index: at, xml: placed.value.xml });
    }
    if (keptChildren.length > 0 && comment.preserved !== undefined)
      comment.preserved.children = keptChildren;
    else
      delete comment.preserved;
  }
  const resourceOps = [];
  if (importedResource || copiedPart || numbering !== destination.package.numbering || styles !== destination.package.styles) {
    const changedTables = new Map(destination.package.annotationRelationships);
    for (const part of changedAnnotationParts) {
      const held = annotationRelationships.get(part) ?? panic("A changed story part has no relationships.");
      changedTables.set(part, held);
    }
    const imported = {
      ...destination,
      package: {
        ...destination.package,
        ...numbering === undefined ? {} : { numbering },
        ...styles === undefined ? {} : { styles },
        ...importedResource ? { relationships, media } : {},
        ...copiedPart ? { copiedParts } : {},
        ...changedAnnotationParts.size > 0 ? { annotationRelationships: changedTables } : {}
      }
    };
    resourceOps.push(packageResourcesOpOf({ before: destination, after: imported }));
  }
  const openStart = importedSlice.openStart === 0 ? 0 : 1;
  const openEnd = importedSlice.openEnd === 0 ? 0 : 1;
  const topParagraphs = blocks.filter((block) => block.type === "paragraph");
  const pasted = (range) => {
    if (annotations !== undefined)
      return {
        type: "pasteBlocks",
        ...range,
        blocks,
        openStart,
        openEnd,
        annotations
      };
    if (topParagraphs.length === blocks.length)
      return {
        type: "replaceFragment",
        ...range,
        paragraphs: topParagraphs,
        openStart,
        openEnd
      };
    return { type: "pasteBlocks", ...range, blocks, openStart, openEnd };
  };
  const withWarnings = (prepared) => prepared.map((commit) => Object.assign(commit, { warnings })).mapError((error) => error.reason === "noChange" ? Object.assign(error, { warnings }) : error);
  if (from.value === undefined || to.value === undefined)
    return withWarnings(session.prepareCellSelectionStructure(state, (at) => pasted({ from: at, to: at }), { resourceOps, semantic: "paste", story }));
  const range = { from: from.value, to: to.value };
  if (moveTarget === undefined)
    return withWarnings(session.prepareIntents(state, {
      intents: [pasted(range)],
      resourceOps,
      semantic: "paste"
    }));
  const target = projection.addressAt(moveTarget);
  if (target.isErr())
    return target;
  return withWarnings(session.prepareIntents(state, {
    intents: [
      topParagraphs.length === blocks.length ? {
        type: "moveFragment",
        target: target.value,
        ...range,
        paragraphs: topParagraphs,
        openStart,
        openEnd
      } : {
        type: "moveBlocks",
        target: target.value,
        ...range,
        blocks,
        openStart,
        openEnd
      }
    ],
    resourceOps,
    semantic: "paste"
  }));
};
var draggedSelection = (dragging, selection) => {
  const node = dragging !== null && "node" in dragging ? dragging.node : undefined;
  return node instanceof NodeSelection ? node : selection;
};
var prepareCanonicalDrop = ({
  session,
  state,
  slice,
  target,
  drag
}) => {
  if (drag === undefined)
    return prepareCanonicalPaste({
      session,
      state,
      slice,
      pasteTarget: target
    });
  const range = rangeAcrossGroupDrawings(state.doc, drag.selection);
  const widened = range.from !== drag.selection.from || range.to !== drag.selection.to;
  switch (drag.type) {
    case "move":
      return prepareCanonicalPaste({
        session,
        state,
        slice: widened ? drag.transform(state.doc.slice(range.from, range.to)) : slice,
        moveTarget: target,
        moveSource: range
      });
    case "copy": {
      const copy = canonicalCopy({ doc: state.doc, selection: drag.selection });
      return prepareCanonicalPaste({
        session,
        state,
        slice: widened ? drag.transform(copy.slice) : slice,
        pasteTarget: target,
        sourceDocument: readModel(session.document),
        sourceCopy: copy
      });
    }
    default:
      return drag.type;
  }
};
export {
  CANONICAL_PASTE_WARNING_CODES,
  canonicalCopy,
  canonicalCopyContent,
  clipboardAnnotations,
  draggedSelection,
  prepareCanonicalDrop,
  prepareCanonicalPaste
};
