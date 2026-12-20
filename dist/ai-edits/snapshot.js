// src/ai-edits/snapshot.ts
import { panic } from "better-result";
import { Fragment } from "prosemirror-model";
import { TableMap } from "prosemirror-tables";
import { INHERITED_PARAGRAPH_NUMBERING } from "../compare/content-types.js";
import { isAltChunkMarkup } from "../docx/altChunk.js";
import {
  EMPTY_BUILT_IN_STYLE_INDEX,
  resolveHeadingLevel
} from "../docx/builtInStyles.js";
import {
  isOpaqueNestedRowMarkup,
  OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC,
  opaqueRevisionCarrierName
} from "../docx/opaqueCarrier.js";
import { recreateProseNodeWithParagraphPropertySource } from "../docx/paragraphPropertySource.js";
import {
  expectCharacterStyleMarkAttrs,
  expectHyperlinkMarkAttrs,
  expectParagraphAttrs,
  expectRunFormattingOverrideMarkAttrs
} from "../prosemirror/attrs/index.js";
import { marksToTextFormatting } from "../prosemirror/conversion/fromProseDoc.js";
import { createListLabelCounter } from "../prosemirror/listLabels.js";
import { CLEARED_LIST_RENDERING_ATTRS } from "../prosemirror/listMarker.js";
import {
  paragraphNumberingAttr,
  readParagraphNumberingAttr
} from "../prosemirror/numberingAttr.js";
import { readOutlineLevelAttr } from "../prosemirror/outlineLevelAttr.js";
import { directParagraphAlignment } from "../prosemirror/paragraphAlignment.js";
import { directParagraphIndentation } from "../prosemirror/paragraphIndentation.js";
import { directParagraphSpacing } from "../prosemirror/paragraphSpacing.js";
import { runFormattingInlineAtomCleanText } from "../prosemirror/runFormattingInlineCarriers.js";
import { authoredRunFormattingFromAttrs } from "../prosemirror/runFormattingProvenance.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "../prosemirror/runFormattingReconciliation.js";
import {
  paragraphRunStyleContext,
  resolveParagraphBodyRunFormatting
} from "../prosemirror/runStyleFormatting.js";
import { paragraphHoldsOnlySectionMark } from "../prosemirror/sectionCarrier.js";
import {
  deriveBlankBlockId,
  deriveBlockId
} from "../types/block-id.js";
import { splitsSurrogatePair } from "./character-boundaries.js";
import {
  buildCleanBlockText
} from "./clean-text.js";
import {
  createNoteReferenceLabeler
} from "./note-references.js";
var metadataBySnapshot = new WeakMap;
var metadataOf = (snapshot) => metadataBySnapshot.get(snapshot) ?? panic("Metadata was requested for a snapshot that did not record it");
var numberingReferenceKeysOf = (snapshot) => metadataOf(snapshot).numberingReferenceKeys;
var storyTablesOf = (snapshot) => metadataOf(snapshot).storyTables;
var sourceDocumentOf = (snapshot) => metadataOf(snapshot).sourceDocument;
var recordedSourceDocumentOf = (snapshot) => metadataBySnapshot.get(snapshot)?.sourceDocument;
var styleResolverOf = (snapshot) => metadataOf(snapshot).styleResolver;
var remapFolioAIEditSnapshotNumberingReferences = (snapshot, numIdMap) => {
  if (numIdMap.size === 0) {
    return snapshot;
  }
  const metadata = metadataOf(snapshot);
  const remapNode = (node) => {
    const remapReference = (numPr) => {
      if (numPr?.kind !== "reference")
        return;
      const numId = numIdMap.get(numPr.numId);
      return numId === undefined ? undefined : paragraphNumberingAttr({ ...numPr, numId });
    };
    const numPr = remapReference(readParagraphNumberingAttr(node.attrs["numPr"]));
    const numPrFromStyle = remapReference(readParagraphNumberingAttr(node.attrs["numPrFromStyle"]));
    if (numPr === undefined && numPrFromStyle === undefined) {
      return node;
    }
    return recreateProseNodeWithParagraphPropertySource(node, {
      attrs: {
        ...node.attrs,
        ...numPr && { numPr },
        ...numPrFromStyle && { numPrFromStyle }
      }
    });
  };
  const remapped = remapDocument(metadata.sourceDocument, remapNode);
  if (remapped === metadata.sourceDocument) {
    return snapshot;
  }
  return createFolioAIEditSnapshotInternal(remapped, metadata.styleResolver);
};
var remapDocument = (doc, remapNode) => {
  const rewrite = (node) => {
    if (node.isText)
      return remapNode(node);
    const children = [];
    let changed = false;
    node.forEach((child) => {
      const next = rewrite(child);
      if (next !== child)
        changed = true;
      children.push(next);
    });
    const withChildren = changed ? recreateProseNodeWithParagraphPropertySource(node, {
      content: Fragment.fromArray(children)
    }) : node;
    return remapNode(withChildren);
  };
  return rewrite(doc);
};
var externalHrefCanCrossPackage = (href) => href.length > 0 && !href.startsWith("#");
var hyperlinkCanCrossPackage = ({
  href,
  rId
}) => externalHrefCanCrossPackage(href) || href.length === 0 && !(typeof rId === "string" && rId.length > 0);
var detachFolioAIEditSnapshotExternalHyperlinks = (snapshot) => {
  const metadata = metadataOf(snapshot);
  let portable = true;
  metadata.sourceDocument.descendants((node) => {
    const emptyHyperlinks = node.attrs["_emptyHyperlinks"];
    if (Array.isArray(emptyHyperlinks)) {
      for (const hyperlink of emptyHyperlinks) {
        if (typeof hyperlink !== "object" || hyperlink === null || "anchor" in hyperlink || "rId" in hyperlink && (typeof hyperlink.href !== "string" || !externalHrefCanCrossPackage(hyperlink.href))) {
          portable = false;
          return false;
        }
      }
    }
    for (const mark of node.marks) {
      if (mark.type.name !== "hyperlink")
        continue;
      if (!hyperlinkCanCrossPackage(expectHyperlinkMarkAttrs(mark))) {
        portable = false;
        return false;
      }
    }
    return true;
  });
  if (!portable)
    return null;
  const remapNode = (node) => {
    const emptyHyperlinks = node.attrs["_emptyHyperlinks"];
    const attrs = Array.isArray(emptyHyperlinks) ? {
      ...node.attrs,
      _emptyHyperlinks: emptyHyperlinks.map(({ rId: _rId, ...hyperlink }) => hyperlink)
    } : node.attrs;
    let marks = node.marks;
    for (const mark of node.marks) {
      if (mark.type.name !== "hyperlink")
        continue;
      const { rId: _rId, ...hyperlink } = expectHyperlinkMarkAttrs(mark);
      marks = marks.map((candidate) => candidate === mark ? mark.type.create(hyperlink) : candidate);
    }
    if (attrs === node.attrs && marks === node.marks)
      return node;
    if (node.isText)
      return node.mark(marks);
    return recreateProseNodeWithParagraphPropertySource(node, { attrs, marks });
  };
  const remapped = remapDocument(metadata.sourceDocument, remapNode);
  return remapped === metadata.sourceDocument ? snapshot : createFolioAIEditSnapshotInternal(remapped, metadata.styleResolver);
};
var remapFolioAIEditSnapshotStyleReferences = ({
  snapshot,
  styleIdMap,
  clearedStyleIds = new Set,
  defaultParagraphStyleId,
  importedStyleResolver,
  reconcileAuthoredFormatting = false
}) => {
  if (defaultParagraphStyleId === undefined && clearedStyleIds.size === 0 && (styleIdMap.size === 0 || [...styleIdMap].every(([source, target]) => source === target))) {
    return snapshot;
  }
  const metadata = metadataOf(snapshot);
  const remapNode = (node) => {
    const styleId = node.attrs["styleId"];
    if (typeof styleId === "string" && clearedStyleIds.has(styleId)) {
      return recreateProseNodeWithParagraphPropertySource(node, {
        attrs: {
          ...node.attrs,
          styleId: node.isTextblock ? defaultParagraphStyleId ?? null : null
        }
      });
    }
    const remappedStyleId = typeof styleId === "string" ? styleIdMap.get(styleId) : undefined;
    if (remappedStyleId !== undefined) {
      return recreateProseNodeWithParagraphPropertySource(node, {
        attrs: { ...node.attrs, styleId: remappedStyleId }
      });
    }
    if (node.isTextblock && typeof styleId !== "string" && defaultParagraphStyleId !== undefined) {
      return recreateProseNodeWithParagraphPropertySource(node, {
        attrs: { ...node.attrs, styleId: defaultParagraphStyleId }
      });
    }
    if (!node.isText)
      return node;
    let marks = node.marks;
    for (const mark of node.marks) {
      if (mark.type.name !== "characterStyle")
        continue;
      const attrs = expectCharacterStyleMarkAttrs(mark);
      if (clearedStyleIds.has(attrs.styleId)) {
        marks = marks.filter((candidate) => candidate !== mark);
        continue;
      }
      const remapped = styleIdMap.get(attrs.styleId);
      if (remapped === undefined)
        continue;
      marks = marks.map((candidate) => candidate === mark ? mark.type.create({ ...attrs, styleId: remapped }) : candidate);
    }
    return marks === node.marks ? node : node.mark(marks);
  };
  const remapped = remapDocument(metadata.sourceDocument, remapNode);
  if (remapped === metadata.sourceDocument)
    return snapshot;
  if (!reconcileAuthoredFormatting) {
    return createFolioAIEditSnapshotInternal(remapped, importedStyleResolver);
  }
  const rebindAuthoredInlineFormatting = (source, candidate) => {
    if (source.childCount !== candidate.childCount) {
      return panic("Style remapping changed the document structure");
    }
    if (source.isInline) {
      const hasAuthoredFormatting = source.marks.some(({ type }) => type.name === "runFormattingOverride" || type.name === "characterStyle");
      if (!hasAuthoredFormatting)
        return candidate;
      return candidate;
    }
    const sourceContext = source.type.name === "paragraph" ? paragraphRunStyleContext(source, metadata.styleResolver) : undefined;
    const candidateContext = candidate.type.name === "paragraph" ? paragraphRunStyleContext(candidate, importedStyleResolver) : undefined;
    const children = [];
    let changed = false;
    source.forEach((sourceChild, _offset, index) => {
      const candidateChild = candidate.child(index);
      let next = rebindAuthoredInlineFormatting(sourceChild, candidateChild);
      if (sourceContext && candidateContext && sourceChild.isInline) {
        const hasAuthoredFormatting = sourceChild.marks.some(({ type }) => type.name === "runFormattingOverride" || type.name === "characterStyle");
        if (hasAuthoredFormatting) {
          const authoredFormatting = readAuthoredRunFormatting({
            context: sourceContext,
            marks: sourceChild.marks,
            styleResolver: metadata.styleResolver
          });
          if (authoredFormatting.styleId !== undefined) {
            authoredFormatting.styleId = styleIdMap.get(authoredFormatting.styleId) ?? authoredFormatting.styleId;
          }
          const marks = reconcileRunFormattingMarks({
            authoredFormatting,
            context: candidateContext,
            node: candidateChild,
            styleResolver: importedStyleResolver
          });
          next = candidateChild.isText ? candidateChild.mark(marks) : recreateProseNodeWithParagraphPropertySource(candidateChild, {
            marks
          });
        }
      }
      if (next !== candidateChild)
        changed = true;
      children.push(next);
    });
    return changed ? recreateProseNodeWithParagraphPropertySource(candidate, {
      content: Fragment.fromArray(children)
    }) : candidate;
  };
  const rebound = rebindAuthoredInlineFormatting(metadata.sourceDocument, remapped);
  return createFolioAIEditSnapshotInternal(rebound, importedStyleResolver);
};
var normalizeFolioAIBlockText = (text) => text.replace(/\s+/gu, " ").trim();
var isFolioAIContentBlock = ({
  text
}) => normalizeFolioAIBlockText(text).length > 0;
var trailingBodyBlockId = ({
  blocks
}) => {
  for (let index = blocks.length - 1;index >= 0; index--) {
    const block = blocks[index];
    if (block !== undefined && block.table === undefined) {
      return block.id;
    }
  }
  return null;
};
var hashFolioAIBlockText = (text) => {
  let hash = 5381;
  for (const character of text) {
    hash = (hash * 33 + (character.codePointAt(0) ?? 0)) % 2147483647;
  }
  return `h${hash.toString(36)}`;
};
var hashFolioAIBlockContent = (text) => hashFolioAIBlockText(normalizeFolioAIBlockText(text));
var EMPTY_FOLIO_AI_BLOCK_STRUCTURAL_BOUNDARIES = Object.freeze([]);
var EMPTY_FOLIO_AI_BLOCK_STRUCTURAL_BOUNDARY_HASH = hashFolioAIBlockText(JSON.stringify(EMPTY_FOLIO_AI_BLOCK_STRUCTURAL_BOUNDARIES));
var projectFolioAIBlockStructuralBoundaries = ({
  structuralBoundaries
}) => {
  let projected;
  for (const boundary of structuralBoundaries) {
    if (boundary.type === "noteReference") {
      (projected ??= []).push({
        type: "noteReference",
        noteType: boundary.noteType,
        offset: boundary.offset,
        length: boundary.length
      });
      continue;
    }
    if (boundary.type !== "pageBreakRun" || !boundary.presentInCleanView) {
      continue;
    }
    (projected ??= []).push({
      type: "pageBreak",
      offset: boundary.offset,
      ...boundary.clear !== undefined ? { clear: boundary.clear } : {}
    });
  }
  return projected ?? EMPTY_FOLIO_AI_BLOCK_STRUCTURAL_BOUNDARIES;
};
var hashFolioAIBlockStructuralBoundaryProjection = (structuralBoundaries) => structuralBoundaries.length === 0 ? EMPTY_FOLIO_AI_BLOCK_STRUCTURAL_BOUNDARY_HASH : hashFolioAIBlockText(JSON.stringify(structuralBoundaries));
var hashFolioAIBlockStructuralBoundaries = (cleanBlock) => hashFolioAIBlockStructuralBoundaryProjection(projectFolioAIBlockStructuralBoundaries(cleanBlock));
var createFolioAITextRangeHandle = ({
  blockId,
  text,
  startOffset,
  endOffset
}) => {
  if (blockId.length === 0 || !Number.isInteger(startOffset) || !Number.isInteger(endOffset) || startOffset < 0 || endOffset <= startOffset || endOffset > text.length || splitsSurrogatePair(text, startOffset) || splitsSurrogatePair(text, endOffset)) {
    return null;
  }
  return {
    type: "textRange",
    story: "main",
    blockId,
    startOffset,
    endOffset,
    selectedTextHash: hashFolioAIBlockText(text.slice(startOffset, endOffset))
  };
};
var TABLE_ROW_NODE_NAME = "tableRow";
var TABLE_ROLE_TABLE = "table";
var TABLE_ROLE_ROW = "row";
var isHiddenTableRow = (node) => node.type.name === TABLE_ROW_NODE_NAME && node.attrs["hidden"] === true;
var noteReferenceLabelsByStory = new WeakMap;
var collectNoteReferenceLabels = (doc) => {
  const cached = noteReferenceLabelsByStory.get(doc);
  if (cached !== undefined) {
    return cached;
  }
  const labels = numberNoteReferencesLazily([doc]);
  noteReferenceLabelsByStory.set(doc, labels);
  return labels;
};
var numberNoteReferencesLazily = (stories) => {
  let numbered;
  const numberStories = () => {
    const labeler = createNoteReferenceLabeler();
    for (const doc of stories) {
      doc.descendants((node) => {
        if (isHiddenTableRow(node)) {
          return false;
        }
        if (node.isTextblock) {
          labeler.numberBlock(node);
          return false;
        }
        return true;
      });
    }
    return labeler;
  };
  return {
    labelOf: (reference) => (numbered ??= numberStories()).labelOf(reference)
  };
};
var alignedNoteReferenceLabels = (base, revised) => numberNoteReferencesLazily([base, revised]);
var relabelFolioAIEditSnapshotNoteReferences = (snapshot, labels) => {
  const metadata = metadataOf(snapshot);
  if (!snapshot.blocks.some((block) => {
    switch (block.kind) {
      case "diagnostic":
        return false;
      case "paragraph":
      case "heading":
      case "listItem":
        return block.structuralBoundaries?.some(({ type }) => type === "noteReference") ?? false;
      default: {
        const unreachable = block;
        return panic("Unhandled snapshot block kind", { block: unreachable });
      }
    }
  })) {
    return snapshot;
  }
  return createFolioAIEditSnapshotInternal(metadata.sourceDocument, metadata.styleResolver, labels);
};
var STORY_TABLE_CONTAINER = "container";
var STORY_TABLE_HIDDEN_SUBTREE = "hidden-subtree";
var STORY_TABLE = "table";
var classifyNonTextblockStoryTableNode = (node) => {
  if (isHiddenTableRow(node) || node.attrs["_omittedGridSlot"]) {
    return STORY_TABLE_HIDDEN_SUBTREE;
  }
  return node.type.spec["tableRole"] === TABLE_ROLE_TABLE ? STORY_TABLE : STORY_TABLE_CONTAINER;
};
var folioStoryTables = (doc) => {
  const tables = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      return false;
    }
    const disposition = classifyNonTextblockStoryTableNode(node);
    if (disposition === STORY_TABLE_HIDDEN_SUBTREE) {
      return false;
    }
    if (disposition === STORY_TABLE) {
      tables.push({ index: tables.length, start: pos, node });
    }
    return true;
  });
  return tables;
};
var getTableLocation = ({
  path,
  blockIndex,
  tableIndexByStart
}) => {
  for (let cellDepth = path.length - 1;cellDepth > 1; cellDepth--) {
    const cell = path[cellDepth];
    if (!cell) {
      continue;
    }
    const role = cell.node.type.spec["tableRole"];
    if (role !== "cell" && role !== "header_cell") {
      continue;
    }
    const row = path[cellDepth - 1];
    const table = path[cellDepth - 2];
    if (!row || !table || row.node.type.spec["tableRole"] !== TABLE_ROLE_ROW || table.node.type.spec["tableRole"] !== TABLE_ROLE_TABLE) {
      return;
    }
    const tableIndex = tableIndexByStart.get(table.start);
    const outerTable = path.find((entry) => entry.node.type.spec["tableRole"] === TABLE_ROLE_TABLE);
    const outerTableIndex = outerTable === undefined ? undefined : tableIndexByStart.get(outerTable.start);
    if (tableIndex === undefined || outerTableIndex === undefined) {
      return;
    }
    const rectangle = TableMap.get(table.node).findCell(cell.start - table.start - 1);
    return {
      outerTableIndex,
      tableIndex,
      rowIndex: row.index,
      cellIndex: cell.index,
      gridColumnIndex: rectangle.left,
      columnSpan: rectangle.right - rectangle.left,
      rowSpan: rectangle.bottom - rectangle.top,
      paragraphIndex: blockIndex
    };
  }
  return;
};
var createFolioAIEditSnapshotInternal = (doc, styleResolver, noteReferenceLabels, numbering, positionalParaIds) => {
  const builtInStyles = styleResolver?.builtInStyles ?? EMPTY_BUILT_IN_STYLE_INDEX;
  const noteReferences = noteReferenceLabels ? { labelOf: noteReferenceLabels.labelOf, numberBlock: () => {} } : createNoteReferenceLabeler();
  const draftBlocks = [];
  const hashCounts = new Map;
  const usedBlockIds = new Set;
  const numberingReferenceKeys = new Set;
  const nextListLabel = createListLabelCounter(numbering ?? null);
  const tables = [];
  const tableIndexByStart = new Map;
  const path = [];
  let blockIndex = 0;
  let blankIndex = 0;
  let diagnosticIndex = 0;
  doc.descendants((node, pos, _parent, index) => {
    while (pos >= (path.at(-1)?.end ?? Number.POSITIVE_INFINITY)) {
      path.pop();
    }
    if (!node.isTextblock) {
      const disposition = classifyNonTextblockStoryTableNode(node);
      if (disposition === STORY_TABLE_HIDDEN_SUBTREE) {
        return false;
      }
      const preserved = node.attrs["_preserved"];
      const preservedChildren = preserved !== null && typeof preserved === "object" && "children" in preserved ? preserved.children : undefined;
      if (Array.isArray(preservedChildren)) {
        for (const child of preservedChildren) {
          if (child === null || typeof child !== "object" || !("xml" in child)) {
            continue;
          }
          const xml = child.xml;
          if (typeof xml !== "string") {
            continue;
          }
          const diagnostic = getOpaqueCarrierDiagnostic(xml);
          if (diagnostic === undefined) {
            continue;
          }
          draftBlocks.push({
            block: {
              id: `opaque-${String(diagnosticIndex++)}`,
              kind: "diagnostic",
              text: diagnostic.text,
              diagnostic: {
                type: "opaqueCarrier",
                carrier: diagnostic.carrier
              }
            }
          });
        }
      }
      if (node.type.name === "preservedBlock") {
        const xml = node.attrs["xml"];
        if (typeof xml === "string") {
          const readerText = node.attrs["readerText"];
          const diagnostic = getOpaqueCarrierDiagnostic(xml, typeof readerText === "string" ? readerText : undefined);
          if (diagnostic !== undefined) {
            const id = `opaque-${String(diagnosticIndex++)}`;
            draftBlocks.push({
              block: {
                id,
                kind: "diagnostic",
                text: diagnostic.text,
                diagnostic: {
                  type: "opaqueCarrier",
                  carrier: diagnostic.carrier
                }
              }
            });
          }
        }
        return false;
      }
      if (disposition === STORY_TABLE) {
        const tableIndex = tables.length;
        tables.push({ index: tableIndex, start: pos, node });
        tableIndexByStart.set(pos, tableIndex);
      }
      if (!node.isLeaf) {
        path.push({ node, start: pos, end: pos + node.nodeSize, index });
      }
      return true;
    }
    noteReferences.numberBlock(node);
    const cleanBlock = buildCleanBlockText(node, pos, {
      fieldResults: "text",
      noteReferences
    });
    const { text } = cleanBlock;
    const structuralBoundaries = projectFolioAIBlockStructuralBoundaries(cleanBlock);
    const structuralBoundaryHash = hashFolioAIBlockStructuralBoundaryProjection(structuralBoundaries);
    const normalizedText = normalizeFolioAIBlockText(text);
    const textHash = hashFolioAIBlockContent(text);
    hashCounts.set(textHash, (hashCounts.get(textHash) ?? 0) + 1);
    const paraIdAttr = node.attrs["paraId"];
    const paraId = typeof paraIdAttr === "string" && paraIdAttr.length > 0 ? paraIdAttr : null;
    const idStabilityAttr = node.attrs["idStability"];
    const idStability = idStabilityAttr === "positional" || paraId !== null && positionalParaIds?.has(paraId) === true ? "positional" : undefined;
    const isBlank = normalizedText.length === 0;
    let id;
    if (isBlank) {
      blankIndex++;
      id = deriveBlankBlockId({
        paraId,
        index: blankIndex,
        taken: usedBlockIds
      });
    } else {
      blockIndex++;
      id = deriveBlockId({ paraId, index: blockIndex, taken: usedBlockIds });
    }
    usedBlockIds.add(id);
    const headingLevel = getHeadingLevel(node, builtInStyles);
    const listAttrs = node.type.name === "paragraph" && !paragraphHoldsOnlySectionMark(node) ? snapshotListAttrs(expectParagraphAttrs(node), styleResolver) : undefined;
    const visibleList = listAttrs === undefined ? undefined : nextListLabel(listAttrs);
    const listLabel = visibleList?.label;
    const kind = getBlockKind(headingLevel, visibleList?.kind === "marker");
    const displayLabel = getDisplayLabel(node, listLabel, kind === "heading");
    const styleId = getStyleId(node);
    const directOutlineLevel = node.type.name === "paragraph" ? expectParagraphAttrs(node)._originalFormatting?.outlineLevel : undefined;
    const numberedListReference = visibleList?.numbering;
    const listReference = visibleList?.kind !== "marker" || numberedListReference === undefined ? undefined : {
      numId: numberedListReference.numId,
      level: numberedListReference.ilvl
    };
    const numberingReferenceKey = listReference ? `${String(listReference.numId)}:${String(listReference.level)}` : null;
    if (numberingReferenceKey) {
      numberingReferenceKeys.add(numberingReferenceKey);
    }
    const directAlignment = getDirectAlignment(node);
    const directSpacing = getDirectSpacing(node);
    const directIndentation = getDirectIndentation(node);
    const previewRuns = getPreviewRuns({
      node,
      nodeFrom: pos,
      cleanBlock,
      styleResolver
    });
    const table = getTableLocation({
      path,
      blockIndex: index,
      tableIndexByStart
    });
    draftBlocks.push({
      block: {
        id,
        kind,
        text,
        ...idStability !== undefined && { idStability },
        ...headingLevel !== undefined && { headingLevel },
        ...displayLabel !== undefined && { displayLabel },
        ...styleId !== undefined && { styleId },
        ...directOutlineLevel !== undefined && { directOutlineLevel },
        statedNumbering: readParagraphNumberingAttr(node.attrs["numPr"]) ?? INHERITED_PARAGRAPH_NUMBERING,
        ...listReference !== undefined && { listReference },
        ...directAlignment !== undefined && { directAlignment },
        ...directSpacing !== undefined && { directSpacing },
        ...directIndentation !== undefined && { directIndentation },
        ...previewRuns !== undefined && { previewRuns },
        ...structuralBoundaries.length > 0 && { structuralBoundaries },
        ...table !== undefined && { table }
      },
      anchor: {
        id,
        from: pos,
        to: pos + node.nodeSize,
        text,
        normalizedText,
        textHash,
        structuralBoundaryHash
      }
    });
    return true;
  });
  const blocks = [];
  const anchors = {};
  for (const draft of draftBlocks) {
    blocks.push(draft.block);
    if (draft.anchor === undefined) {
      continue;
    }
    anchors[draft.block.id] = {
      ...draft.anchor,
      hashOccurrenceCount: hashCounts.get(draft.anchor.textHash) ?? 0
    };
  }
  const snapshot = { blocks, anchors };
  metadataBySnapshot.set(snapshot, {
    numberingReferenceKeys: [...numberingReferenceKeys],
    sourceDocument: doc,
    styleResolver,
    storyTables: tables
  });
  return snapshot;
};
var getOpaqueCarrierDiagnostic = (xml, readerText) => {
  if (isAltChunkMarkup(xml)) {
    return {
      carrier: "w:altChunk",
      text: readerText === undefined ? "[Unsupported w:altChunk content]" : `[Unsupported w:altChunk content] ${readerText}`
    };
  }
  const elementName = opaqueRevisionCarrierName(xml);
  if (elementName !== undefined) {
    return {
      carrier: elementName,
      text: OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC
    };
  }
  return isOpaqueNestedRowMarkup(xml) ? { carrier: "w:tr", text: "[Unsupported nested w:tr content]" } : undefined;
};
var createFolioAIEditSnapshot = (doc) => createFolioAIEditSnapshotInternal(doc, null);
var createFolioAIEditSnapshotWithStyleResolver = (doc, styleResolver, numbering) => createFolioAIEditSnapshotInternal(doc, styleResolver, undefined, numbering);
var createReviewerSnapshot = ({
  doc,
  styleResolver,
  numbering,
  positionalParaIds
}) => createFolioAIEditSnapshotInternal(doc, styleResolver, undefined, numbering, positionalParaIds);
var getBlockKind = (headingLevel, showsMarker) => {
  if (headingLevel !== undefined) {
    return "heading";
  }
  return showsMarker ? "listItem" : "paragraph";
};
var withoutListRenderingAttrs = (attrs) => Object.fromEntries(Object.entries(attrs).filter(([key]) => !Object.hasOwn(CLEARED_LIST_RENDERING_ATTRS, key)));
var snapshotListAttrs = (attrs, styleResolver) => {
  if (styleResolver === null)
    return attrs;
  const needsStyleNumbering = typeof attrs.styleId === "string" || attrs.numPrFromStyle !== null && attrs.numPrFromStyle !== undefined || attrs.numPr?.kind === "levelOnly" || attrs._propertyChanges?.some(({ previousFormatting }) => previousFormatting !== undefined && (typeof previousFormatting.styleId === "string" || previousFormatting.numPrFromStyle !== null && previousFormatting.numPrFromStyle !== undefined || previousFormatting.numPr?.kind === "levelOnly")) === true;
  if (!needsStyleNumbering)
    return attrs;
  const styleNumbering = (styleId) => styleResolver.resolveParagraphStyle(typeof styleId === "string" ? styleId : null).paragraphFormatting?.numPr;
  const styleNumberingAttr = (styleId) => {
    const numbering = styleNumbering(styleId);
    return numbering === undefined ? null : paragraphNumberingAttr(numbering);
  };
  const currentStyleNumbering = styleNumberingAttr(attrs.styleId);
  const dropsCachedStyleNumbering = attrs.numPr == null && attrs.numPrFromStyle != null && currentStyleNumbering === null;
  const currentAttrs = dropsCachedStyleNumbering ? withoutListRenderingAttrs({ ...attrs }) : { ...attrs };
  delete currentAttrs.numPrFromStyle;
  return {
    ...currentAttrs,
    ...currentStyleNumbering === null ? {} : { numPrFromStyle: currentStyleNumbering },
    ...attrs._propertyChanges === null || attrs._propertyChanges === undefined ? {} : {
      _propertyChanges: attrs._propertyChanges.map((change) => ({
        ...change,
        ...change.previousFormatting === undefined ? {} : {
          previousFormatting: {
            ...change.previousFormatting,
            numPrFromStyle: styleNumberingAttr(change.previousFormatting.styleId)
          }
        }
      }))
    }
  };
};
var getHeadingLevel = (node, styles) => {
  const styleId = node.attrs["styleId"];
  const level = resolveHeadingLevel({
    outlineLevel: readOutlineLevelAttr(node.attrs["outlineLevel"]),
    styleId: typeof styleId === "string" ? styleId : null
  }, styles);
  return level === undefined ? undefined : level + 1;
};
var getDisplayLabel = (node, listLabel, isHeading) => {
  if (listLabel !== undefined) {
    return listLabel;
  }
  const styleId = node.attrs["styleId"];
  if (isHeading && typeof styleId === "string") {
    return styleId;
  }
  return;
};
var getStyleId = (node) => {
  const styleId = node.attrs["styleId"];
  return typeof styleId === "string" && styleId.length > 0 ? styleId : undefined;
};
var getDirectAlignment = (node) => directParagraphAlignment(expectParagraphAttrs(node));
var getDirectSpacing = (node) => directParagraphSpacing(expectParagraphAttrs(node));
var getDirectIndentation = (node) => directParagraphIndentation(expectParagraphAttrs(node));
var DELETION_MARK = "deletion";
var HIDDEN_MARK = "hidden";
var RUN_FORMATTING_OVERRIDE_MARK = "runFormattingOverride";
var CHARACTER_STYLE_MARK = "characterStyle";
var getPreviewRuns = ({
  node,
  nodeFrom,
  cleanBlock,
  styleResolver
}) => {
  const runs = [];
  const defaultStyle = getDefaultPreviewRunStyle(node, styleResolver);
  let paragraphStyleContext;
  let cleanOffset = 0;
  const pushRun = (child, text) => {
    const style = getPreviewRunStyle(child.marks, defaultStyle);
    const hasAuthorshipCarrier = child.marks.some(({ type }) => type.name === RUN_FORMATTING_OVERRIDE_MARK || type.name === CHARACTER_STYLE_MARK);
    let directFormatting;
    if (!hasAuthorshipCarrier) {
      directFormatting = getDirectPreviewRunStyleFromMarks(child.marks, defaultStyle);
    } else {
      paragraphStyleContext ??= paragraphRunStyleContext(node, styleResolver);
      const directTextFormatting = marksToTextFormatting(child.marks, {
        baseParagraphFormatting: paragraphStyleContext.baseParagraphFormatting,
        inheritedFormatting: paragraphStyleContext.paragraphFormatting,
        styleResolver
      });
      directFormatting = getDirectPreviewRunStyle(child.marks, directTextFormatting, styleResolver);
    }
    const previous = runs.at(-1);
    if (previous && samePreviewRunStyle(previous, style) && sameDirectFormatting(previous.directFormatting, directFormatting)) {
      previous.text += text;
      return;
    }
    runs.push({
      text,
      ...style,
      ...!isEmptyPreviewRunStyle(directFormatting) && { directFormatting }
    });
  };
  node.descendants((child, relativePosition) => {
    const start = nodeFrom + 1 + relativePosition;
    const noteReference = cleanBlock.structuralBoundaries.find((boundary) => boundary.type === "noteReference" && boundary.from === start);
    let text;
    if (noteReference !== undefined) {
      text = cleanBlock.text.slice(noteReference.offset, noteReference.offset + noteReference.length);
    } else if (child.type.name === "structuredField") {
      text = child.textContent;
    } else {
      text = child.isText ? child.text : runFormattingInlineAtomCleanText(child);
    }
    if (text === undefined || text === null || text.length === 0)
      return true;
    if (child.marks.some((mark) => mark.type.name === DELETION_MARK || mark.type.name === HIDDEN_MARK)) {
      return false;
    }
    while ((cleanBlock.offsets[cleanOffset] ?? Number.POSITIVE_INFINITY) < start) {
      cleanOffset++;
    }
    const lastCharacterPosition = child.isText && noteReference === undefined ? start + text.length - 1 : start;
    if (cleanBlock.offsets[cleanOffset] !== start || cleanBlock.offsets[cleanOffset + text.length - 1] !== lastCharacterPosition) {
      return false;
    }
    cleanOffset += text.length;
    if (child.type.name === "structuredField") {
      child.forEach((run) => {
        if (run.isText && run.text)
          pushRun(run, run.text);
      });
      return false;
    }
    pushRun(child, text);
    return false;
  });
  if (runs.every(isUnstyledPreviewRun)) {
    return;
  }
  return runs;
};
var getDefaultPreviewRunStyle = (node, styleResolver) => {
  const attrs = expectParagraphAttrs(node);
  const formatting = attrs.defaultTextFormatting ?? resolveParagraphBodyRunFormatting({
    styleId: attrs.styleId,
    tableRunFormatting: attrs._tableRunFormatting,
    styleResolver
  }).defaultFormatting;
  if (typeof formatting !== "object" || formatting === null) {
    return {};
  }
  return {
    ...getBooleanTextFormatting(formatting),
    ...getFontSizeTextFormatting(formatting),
    ...getFontFamilyTextFormatting(formatting),
    ...getColorTextFormatting(formatting)
  };
};
var getPreviewRunStyle = (marks, defaultStyle) => {
  const {
    bold: _bold,
    italic: _italic,
    underline: _underline,
    strike: _strike,
    ...inherited
  } = defaultStyle;
  const style = { ...inherited };
  for (const mark of marks) {
    switch (mark.type.name) {
      case "bold":
        style.bold = true;
        break;
      case "italic":
        style.italic = true;
        break;
      case "underline":
        if (isUnderlineEnabled(mark.attrs["style"])) {
          style.underline = true;
        }
        break;
      case "strike":
        style.strike = true;
        break;
      case "fontSize": {
        const size = Number(mark.attrs["size"]);
        if (Number.isFinite(size) && size > 0) {
          style.fontSizePt = size / 2;
        }
        break;
      }
      case "fontFamily": {
        const fontFamily = getFontFamilyFromAttrs(mark.attrs);
        if (fontFamily !== undefined) {
          style.fontFamily = fontFamily;
        }
        break;
      }
      case "textColor": {
        const color = getColorFromAttrs(mark.attrs);
        if (color !== undefined) {
          style.color = color;
        }
        break;
      }
      default:
        break;
    }
  }
  const overrideMark = marks.find(({ type }) => type.name === RUN_FORMATTING_OVERRIDE_MARK);
  if (!overrideMark) {
    return style;
  }
  const overrides = expectRunFormattingOverrideMarkAttrs(overrideMark);
  if (overrides.bold === false) {
    delete style.bold;
  }
  if (overrides.italic === false) {
    delete style.italic;
  }
  if (overrides.underline === "none") {
    delete style.underline;
  }
  const hasDoubleStrike = marks.some((mark) => mark.type.name === "strike" && mark.attrs["double"] === true);
  if (overrides.strike === false && !hasDoubleStrike) {
    delete style.strike;
  }
  if (overrides.color === "auto") {
    delete style.color;
  }
  return style;
};
var getDirectPreviewRunStyleFromMarks = (marks, inheritedStyle) => {
  const markedStyle = getPreviewRunStyle(marks, {});
  const directStyle = {};
  for (const property of ["bold", "italic", "underline", "strike"]) {
    if (Boolean(markedStyle[property]) !== Boolean(inheritedStyle[property])) {
      directStyle[property] = Boolean(markedStyle[property]);
    }
  }
  if (markedStyle.fontFamily !== undefined && markedStyle.fontFamily !== inheritedStyle.fontFamily) {
    directStyle.fontFamily = markedStyle.fontFamily;
  }
  if (markedStyle.fontSizePt !== undefined && markedStyle.fontSizePt !== inheritedStyle.fontSizePt) {
    directStyle.fontSizePt = markedStyle.fontSizePt;
  }
  if (markedStyle.color !== undefined && markedStyle.color !== inheritedStyle.color) {
    directStyle.color = markedStyle.color;
  }
  return directStyle;
};
var getDirectPreviewRunStyle = (marks, formatting, styleResolver) => {
  let directFormatting = formatting;
  if (!styleResolver) {
    const overrideMark = marks.find(({ type }) => type.name === RUN_FORMATTING_OVERRIDE_MARK);
    const authoredFormatting = overrideMark ? authoredRunFormattingFromAttrs(expectRunFormattingOverrideMarkAttrs(overrideMark)) : undefined;
    if (authoredFormatting !== undefined) {
      directFormatting = authoredFormatting;
    } else if (marks.some(({ type }) => type.name === CHARACTER_STYLE_MARK)) {
      directFormatting = {};
    }
  }
  const directStyle = {};
  for (const property of ["bold", "italic"]) {
    if (directFormatting[property] !== undefined) {
      directStyle[property] = directFormatting[property];
    }
  }
  if (directFormatting.underline !== undefined) {
    directStyle.underline = isUnderlineEnabled(directFormatting.underline);
  }
  if (directFormatting.strike !== undefined) {
    directStyle.strike = directFormatting.strike;
  } else if (directFormatting.doubleStrike === true) {
    directStyle.strike = true;
  }
  const fontFamily = directFormatting.fontFamily ? getFontFamilyFromAttrs(directFormatting.fontFamily) : undefined;
  if (fontFamily !== undefined) {
    directStyle.fontFamily = fontFamily;
  }
  const fontSizePt = getFontSizeTextFormatting(directFormatting).fontSizePt;
  if (fontSizePt !== undefined) {
    directStyle.fontSizePt = fontSizePt;
  }
  const color = directFormatting.color ? getColorFromAttrs(directFormatting.color) : undefined;
  if (color !== undefined) {
    directStyle.color = color;
  }
  return directStyle;
};
var getBooleanTextFormatting = (formatting) => ({
  ...Reflect.get(formatting, "bold") === true && { bold: true },
  ...Reflect.get(formatting, "italic") === true && { italic: true },
  ...isUnderlineEnabled(Reflect.get(formatting, "underline")) && {
    underline: true
  },
  ...Reflect.get(formatting, "strike") === true && { strike: true }
});
var isUnderlineEnabled = (underline) => {
  if (underline === undefined || underline === null || underline === false) {
    return false;
  }
  if (underline === true) {
    return true;
  }
  if (typeof underline === "string") {
    return underline !== "none";
  }
  if (typeof underline !== "object") {
    return false;
  }
  const style = Reflect.get(underline, "style");
  return style !== "none";
};
var getFontSizeTextFormatting = (formatting) => {
  const fontSize = Number(Reflect.get(formatting, "fontSize"));
  if (!Number.isFinite(fontSize) || fontSize <= 0) {
    return {};
  }
  return { fontSizePt: fontSize / 2 };
};
var getFontFamilyTextFormatting = (formatting) => {
  const fontFamilyValue = Reflect.get(formatting, "fontFamily");
  if (typeof fontFamilyValue !== "object" || fontFamilyValue === null) {
    return {};
  }
  const fontFamily = getFontFamilyFromAttrs(fontFamilyValue);
  return fontFamily === undefined ? {} : { fontFamily };
};
var getColorTextFormatting = (formatting) => {
  const colorValue = Reflect.get(formatting, "color");
  if (typeof colorValue !== "object" || colorValue === null) {
    return {};
  }
  const color = getColorFromAttrs(colorValue);
  return color === undefined ? {} : { color };
};
var getFontFamilyFromAttrs = (attrs) => {
  const ascii = Reflect.get(attrs, "ascii");
  if (typeof ascii === "string" && ascii.length > 0) {
    return ascii;
  }
  const hAnsi = Reflect.get(attrs, "hAnsi");
  if (typeof hAnsi === "string" && hAnsi.length > 0) {
    return hAnsi;
  }
  return;
};
var getColorFromAttrs = (attrs) => {
  const rgb = Reflect.get(attrs, "rgb") ?? Reflect.get(attrs, "val");
  if (typeof rgb !== "string" || !/^[0-9a-fA-F]{6}$/u.test(rgb)) {
    return;
  }
  return `#${rgb}`;
};
var samePreviewRunStyle = (run, style) => run.bold === style.bold && run.italic === style.italic && run.underline === style.underline && run.strike === style.strike && run.fontFamily === style.fontFamily && run.fontSizePt === style.fontSizePt && run.color === style.color;
var isEmptyPreviewRunStyle = ({
  bold,
  italic,
  underline,
  strike,
  fontFamily,
  fontSizePt,
  color
}) => bold === undefined && italic === undefined && underline === undefined && strike === undefined && fontFamily === undefined && fontSizePt === undefined && color === undefined;
var sameDirectFormatting = (left, right) => left === undefined && isEmptyPreviewRunStyle(right) || left !== undefined && left.bold === right.bold && left.italic === right.italic && left.underline === right.underline && left.strike === right.strike && left.fontFamily === right.fontFamily && left.fontSizePt === right.fontSizePt && left.color === right.color;
var isUnstyledPreviewRun = ({
  directFormatting,
  ...style
}) => isEmptyPreviewRunStyle(style) && (directFormatting === undefined || isEmptyPreviewRunStyle(directFormatting));
export {
  alignedNoteReferenceLabels,
  collectNoteReferenceLabels,
  createFolioAIEditSnapshot,
  createFolioAIEditSnapshotWithStyleResolver,
  createFolioAITextRangeHandle,
  createReviewerSnapshot,
  detachFolioAIEditSnapshotExternalHyperlinks,
  folioStoryTables,
  hashFolioAIBlockContent,
  hashFolioAIBlockStructuralBoundaries,
  hashFolioAIBlockText,
  isFolioAIContentBlock,
  isHiddenTableRow,
  normalizeFolioAIBlockText,
  numberingReferenceKeysOf,
  projectFolioAIBlockStructuralBoundaries,
  recordedSourceDocumentOf,
  relabelFolioAIEditSnapshotNoteReferences,
  remapFolioAIEditSnapshotNumberingReferences,
  remapFolioAIEditSnapshotStyleReferences,
  sourceDocumentOf,
  storyTablesOf,
  styleResolverOf,
  trailingBodyBlockId
};
