// src/prosemirror/conversion/toProseDoc.ts
import { panic } from "better-result";
import {
  DRAWING_RAW_XML_MODES,
  PARSE_WARNING_CODES,
  tableWithPhysicalColumns
} from "@stll/docx-core/model";
import { preservedCommentRangeMarkersAt } from "@stll/docx-core/ops";
import { rangedCommentIds } from "../../docx/commentAnchorIndex.js";
import { copyLiftedTextBoxes } from "../../docx/drawingGroupChildren.js";
import { resolveColorValueToHex } from "../../docx/drawingUtils.js";
import { withFieldWrapperCaptures } from "../../docx/fieldWrapperCaptures.js";
import { canReplayEditableImageRawXml } from "../../docx/imageRawXml.js";
import {
  isInlineSdtContent,
  isTrackedChangeWrapperChild,
  withLinkedPiecesInWrappers
} from "../../docx/inlineWrapperContent.js";
import {
  listRenderingDefinitionsMatch,
  resolveListRenderingDefinition
} from "../../docx/listRendering.js";
import {
  getCachedNumberingMap
} from "../../docx/numberingParser.js";
import {
  createProseParagraphWithPropertySource,
  getDocumentParagraphPropertySourceContract,
  paragraphFormattingWithAuthoredIndentation,
  PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR,
  proseParagraphAttrsWithoutPropertySource,
  recreateProseNodeWithParagraphPropertySource,
  sealParagraphFacts,
  transportTableCellsWithParagraphPropertySources
} from "../../docx/paragraphPropertySource.js";
import {
  visitInlineContentSlots,
  visitInlineContentSlotsInContent
} from "../../docx/paragraphTraversal.js";
import { isBaselineVertAlign } from "../../docx/runParser.js";
import { replayableShapeAlternateContent } from "../../docx/shapeAlternateContent.js";
import { resolveTableLook } from "../../docx/tableLook.js";
import {
  calculateRowSpans
} from "../../docx/verticalMergeProjection.js";
import { copiedWrapPolygon } from "../../docx/wrapPolygon.js";
import {
  buildPageBreakRunSourceDescendantIndex
} from "../../internal/pageBreakRunSourceDescendantIndex.js";
import { createStyleEngine } from "../../style-engine/index.js";
import { outlineAttrForDash } from "../../types/documentEnumValues.js";
import { cssBorderStyleForDash } from "../../utils/borderCss.js";
import { normalizeHorizontalScalePercent } from "../../utils/horizontalScale.js";
import { mergeParagraphFormatting } from "../../utils/paragraphFormattingMerge.js";
import { tableOfContentsStyleLevel } from "../../utils/tableOfContentsStyle.js";
import { mergeTextFormatting } from "../../utils/textFormattingMerge.js";
import { emuToPixels, emuToStrokePixels } from "../../utils/units.js";
import { withAlternateContent } from "../alternateContentAttrs.js";
import {
  expectInlineWrapperMarkAttrs,
  expectTrackedChangeMarkAttrs
} from "../attrs/index.js";
import { authoredTransformAttrs } from "../authoredTransformAttrs.js";
import { setAutospacingBaseValue } from "../autospacingBase.js";
import { bookmarkBoundaryAttrsFromMarker } from "../bookmarkBoundaryAttrs.js";
import {
  trackedCommentBoundaryOwner
} from "../commentBoundaryOwnership.js";
import { withEnclosingRevision } from "../contentControlRevisions.js";
import { emptyFieldRunPropertyChanges } from "../emptyFieldResultRuns.js";
import { planEmptyRanges } from "../emptyRangeAnchor.js";
import {
  textFormattingToMarks
} from "../extensions/marks/markUtils.js";
import { BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME } from "../extensions/nodes/BlockCommentRangeBoundaryExtension.js";
import { BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME } from "../extensions/nodes/BlockMoveRangeBoundaryExtension.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "../extensions/nodes/CommentRangeBoundaryExtension.js";
import { MOVE_RANGE_BOUNDARY_NODE_NAME } from "../extensions/nodes/MoveRangeBoundaryExtension.js";
import { RANGE_ANCHOR_NODE_NAME } from "../extensions/nodes/RangeAnchorExtension.js";
import { INLINE_CONTENT_CONTROL_NODE_NAME } from "../extensions/nodes/SdtExtension.js";
import {
  fieldCommentCoverage,
  fieldRequiresStructuredContent
} from "../fieldRepresentation.js";
import { getInlineDisplayText } from "../inlineDisplayText.js";
import { inlineWrapperLayer } from "../inlineWrapperStack.js";
import { CLEARED_LIST_RENDERING_ATTRS } from "../listMarker.js";
import { listRenderingFor } from "../listRendering.js";
import { listRenderingAttrPatch } from "../listRenderingAttrs.js";
import { stampNumberedRefFieldBaselines } from "../numberedRefFields.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingAttr,
  paragraphNumberingSourcesFromBoundary
} from "../numberingAttr.js";
import { pageBreakRunParagraphProjectionDispositionForFeatures } from "../pageBreakRunProjection.js";
import { directionFromBidi } from "../paragraphDirection.js";
import { paragraphIndentationFromFormatting } from "../paragraphIndentation.js";
import { lineSpacingProvenanceFromSpacing } from "../paragraphSpacing.js";
import { isRunContentProjectionNode } from "../runContentProjection.js";
import {
  hasRunIdentityPayload,
  RUN_IDENTITY_MARK_NAME,
  runIdentityAttrs
} from "../runIdentity.js";
import {
  CarrierContinuationCache,
  continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks,
  continueSourceCarrierIdentitiesAcrossRevisions,
  continueSourceCarrierIdentitiesKeeping
} from "../runIdentityAcrossRevisions.js";
import {
  hasDirectRunFormatting,
  resolveParagraphInheritedRunFormatting,
  stripParagraphMarkOnlyFormatting
} from "../runStyleFormatting.js";
import { schema } from "../schema/index.js";
import { PRESERVED_XML_LEVELS } from "../schema/nodes.js";
import {
  extractTableParagraphOverlay,
  paragraphStyleCascadeAttrs,
  resolveRunFormattingWithoutDefaults
} from "../styles/paragraphStyleCascade.js";
import { listIndentationProvenancePatch } from "../styles/resolvedStyleAttrs.js";
import { cascadeStyleTextFormatting } from "../styles/styleToggleCascade.js";
import {
  tableCellStyleRegions,
  tableRowStyleRegions,
  tableStyleHeaderRows
} from "../styles/tableStyleRegions.js";
import {
  canCarryTrackedRunMark,
  trackedRunInlineAtomDisposition
} from "../trackedRunInlineAtoms.js";
import {
  assertValidProseMirrorDocument,
  assertValidProseMirrorDocumentKeeping
} from "../validation.js";
import {
  cellMarginsToAttrs,
  resolveEffectiveTableCellFormatting,
  rowExceptionCellMargins
} from "./effectiveTableCellFormatting.js";
import {
  HYPHEN_ELEMENT_MARK_NAME,
  HYPHEN_TEXT_CARRIERS
} from "./hyphenTextCarriers.js";
import { createMarkInterner } from "./markInterner.js";
import { markupViewSources } from "./markupViewSource.js";
import { hasSinkChildren } from "./preservedSinkCarriers.js";
import { sdtAttrsFromProperties } from "./sdtAttrs.js";
import { setResolvedVMergeRowBorders } from "./vMergeRowBorders.js";
var DETACHED_WATERMARK_HOST = Symbol.for("stll.detachedWatermarkHost");
var noPageBreakProjectionWarning = () => {};
var pageBreakProjectionWarn = (warn) => warn === undefined ? noPageBreakProjectionWarning : (detail) => {
  warn({
    code: PARSE_WARNING_CODES.pageBreakProjectionApproximated,
    detail
  });
};
var newTextBoxGroupSalt = () => Math.random().toString(36).slice(2, 10);
var textBoxGroupIdsFrom = (salt, counter) => () => `${salt}:${counter.value++}`;
var createTextBoxGroupIdFactory = (salt = newTextBoxGroupSalt()) => textBoxGroupIdsFrom(salt, { value: 0 });
var runIdentityMark = (run, nextRunIdentityId) => {
  const payload = {
    preservedAttributes: run.preservedAttributes,
    preserved: run.formatting?.preserved,
    emptyFormatting: run.formatting !== undefined && Object.keys(run.formatting).length === 0 ? true : undefined
  };
  if (!runHasPageBreakContent(run) && !runHasMixedContent(run) && !hasRunIdentityPayload(payload)) {
    return null;
  }
  return schema.mark(RUN_IDENTITY_MARK_NAME, runIdentityAttrs(nextRunIdentityId(), payload));
};
var createHyperlinkInstanceIndexAllocator = () => {
  let index = 0;
  return () => index++;
};
var createNoteReferenceOccurrenceAllocator = () => {
  let index = 0;
  return () => `source-note:${index++}`;
};
var visitBookmarkBoundaries = (blocks, countBoundary) => {
  const countMarkersWhere = (markers, stands) => {
    for (const { index, marker } of markers ?? []) {
      if (stands(index)) {
        countBoundary({
          id: marker.id,
          type: marker.type === "bookmarkStart" ? "start" : "end",
          placement: "structural"
        });
      }
    }
  };
  const countMarkersAt = (markers, at) => countMarkersWhere(markers, (index) => index === at);
  const countMarkersFrom = (markers, from) => countMarkersWhere(markers, (index) => index >= from);
  const visitRun = (run) => {
    for (const content of run.content) {
      if (content.type === "shape" && content.shape.textBody) {
        visitBlocks(content.shape.textBody.content);
      }
    }
  };
  const visitHyperlink = (hyperlink) => {
    for (const child of hyperlink.children) {
      switch (child.type) {
        case "bookmarkStart":
          countBoundary({ id: child.id, type: "start", placement: "inline" });
          break;
        case "bookmarkEnd":
          countBoundary({ id: child.id, type: "end", placement: "inline" });
          break;
        case "commentRangeStart":
        case "commentRangeEnd":
          break;
        case "commentReference":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        case "run":
          visitRun(child);
          break;
        case "preservedInline":
          break;
        case "inlineWrapper":
        case "complexField":
          visitParagraphContent(child);
          break;
        default: {
          const unsupported = child;
          panic(`Unsupported hyperlink child: ${JSON.stringify(unsupported)}`);
        }
      }
    }
  };
  const visitParagraphContent = (content) => {
    switch (content.type) {
      case "bookmarkStart":
        countBoundary({ id: content.id, type: "start", placement: "inline" });
        return;
      case "bookmarkEnd":
        countBoundary({ id: content.id, type: "end", placement: "inline" });
        return;
      case "run":
        visitRun(content);
        return;
      case "hyperlink":
        visitHyperlink(content);
        return;
      case "simpleField":
        for (const child of content.content) {
          visitParagraphContent(child);
        }
        return;
      case "complexField":
        for (const run of [
          ...content.fieldCode ?? [],
          ...content.fieldResult
        ]) {
          visitRun(run);
        }
        return;
      case "inlineSdt":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
      case "inlineWrapper":
        for (const child of content.content) {
          visitParagraphContent(child);
        }
        return;
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
      case "mathEquation":
      case "preservedInline":
        return;
      default: {
        const unsupported = content;
        panic(`Unsupported paragraph content: ${JSON.stringify(unsupported)}`);
      }
    }
  };
  const visitBlocks = (nestedBlocks) => {
    for (const block of nestedBlocks) {
      switch (block.type) {
        case "paragraph":
          for (const content of block.content) {
            visitParagraphContent(content);
          }
          break;
        case "table":
          for (const [rowIndex, row] of block.rows.entries()) {
            countMarkersAt(block.bookmarks, rowIndex);
            for (const [cellIndex, cell] of row.cells.entries()) {
              countMarkersAt(row.bookmarks, cellIndex);
              visitBlocks(cell.content);
            }
            countMarkersFrom(row.bookmarks, row.cells.length);
          }
          countMarkersFrom(block.bookmarks, block.rows.length);
          break;
        case "blockSdt":
        case "blockCustomXml":
          visitBlocks(block.content);
          break;
        case "preservedBlock":
          break;
        case "bookmarkStart":
          countBoundary({
            id: block.id,
            type: "start",
            placement: "structural"
          });
          break;
        case "bookmarkEnd":
          countBoundary({ id: block.id, type: "end", placement: "structural" });
          break;
        case "commentRangeStart":
        case "commentRangeEnd":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        default: {
          const unsupported = block;
          panic(`Unsupported block content: ${JSON.stringify(unsupported)}`);
        }
      }
    }
  };
  visitBlocks(blocks);
};
var pairedOf = (counts) => new Set([...counts].flatMap(([id, count]) => count.starts === 1 && count.ends === 1 && count.firstStart !== undefined && count.firstEnd !== undefined && (count.firstStart < count.firstEnd || count.structural > 0) ? [id] : []));

class BookmarkBoundaryCounts {
  counts = new Map;
  position = 0;
  count({ id, type, placement }) {
    const count = this.counts.get(id) ?? { starts: 0, ends: 0, structural: 0 };
    if (placement === "structural")
      count.structural += 1;
    if (type === "start") {
      count.starts += 1;
      count.firstStart ??= this.position;
    } else {
      count.ends += 1;
      count.firstEnd ??= this.position;
    }
    this.position += 1;
    this.counts.set(id, count);
  }
  paired() {
    return pairedOf(this.counts);
  }
}
var collectPairedBookmarkIds = (blocks) => {
  const boundaries = new BookmarkBoundaryCounts;
  visitBookmarkBoundaries(blocks, (boundary) => boundaries.count(boundary));
  return boundaries.paired();
};
class RecordedMembership {
  answers = new Map;
  source;
  constructor(source) {
    this.source = source;
  }
  has(value) {
    const answer = this.source.has(value);
    this.answers.set(value, answer);
    return answer;
  }
}
var setReadsHold = (reads, set) => {
  for (const [value, answer] of reads.answers)
    if (set.has(value) !== answer)
      return false;
  return true;
};
var holdsInOrder = (ids, set) => {
  if (ids.length !== set.size)
    return false;
  let index = 0;
  for (const id of set) {
    if (ids[index] !== id)
      return false;
    index += 1;
  }
  return true;
};
var storyReadsHold = (reads, state) => (!reads.textBoxGroups.used || reads.textBoxGroups.start === state.textBoxGroups.value) && (reads.hyperlinks.taken === 0 || reads.hyperlinks.start === state.hyperlinks.value) && (reads.noteOccurrences.taken === 0 || reads.noteOccurrences.start === state.noteOccurrences.value) && setReadsHold(reads.pairedBookmarkIds, state.pairedBookmarkIds) && setReadsHold(reads.storyRangedCommentIds, state.storyRangedCommentIds) && holdsInOrder(reads.openCommentIds.start, state.openCommentIds);
var advanceStory = (reads, state) => {
  state.textBoxGroups.value += reads.textBoxGroups.taken;
  state.hyperlinks.value += reads.hyperlinks.taken;
  state.noteOccurrences.value += reads.noteOccurrences.taken;
  if (reads.openCommentIds.end === reads.openCommentIds.start)
    return;
  state.openCommentIds.clear();
  for (const id of reads.openCommentIds.end)
    state.openCommentIds.add(id);
};
var setReadsOf = (set) => ({
  answers: set.answers
});
var sealBlockFacts = (block) => {
  const visit = (blocks) => {
    for (const child of blocks) {
      switch (child.type) {
        case "paragraph":
          sealParagraphFacts(child);
          break;
        case "table":
          for (const row of child.rows)
            for (const cell of row.cells)
              visit(cell.content);
          break;
        case "blockSdt":
        case "blockCustomXml":
          visit(child.content);
          break;
        case "preservedBlock":
        case "bookmarkStart":
        case "bookmarkEnd":
        case "commentRangeStart":
        case "commentRangeEnd":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        default: {
          const _ = child;
          return _;
        }
      }
    }
  };
  visit([block]);
};
var NO_BLOCK_MARKERS = { bookmarks: [], commentStarts: [] };

class ProjectionBlockCache {
  salt = newTextBoxGroupSalt();
  carriers = new CarrierContinuationCache;
  validated;
  inputs;
  context;
  blocks = new WeakMap;
  markers = new WeakMap;
  storyMarkers(blocks) {
    const boundaries = new BookmarkBoundaryCounts;
    const ranged = new Set;
    for (const block of blocks) {
      let markers = this.markers.get(block);
      if (markers === undefined) {
        const bookmarks = [];
        visitBookmarkBoundaries([block], (boundary) => bookmarks.push(boundary));
        const commentStarts = [...rangedCommentIds([block])];
        markers = bookmarks.length === 0 && commentStarts.length === 0 ? NO_BLOCK_MARKERS : { bookmarks, commentStarts };
        this.markers.set(block, markers);
      }
      if (markers === NO_BLOCK_MARKERS)
        continue;
      for (const boundary of markers.bookmarks)
        boundaries.count(boundary);
      for (const id of markers.commentStarts)
        ranged.add(id);
    }
    return { pairedBookmarkIds: boundaries.paired(), rangedCommentIds: ranged };
  }
  packageContext(inputs) {
    const current = this.inputs;
    if (this.context !== undefined && current !== undefined && current.styles === inputs.styles && current.theme === inputs.theme && current.numbering === inputs.numbering && current.warn === inputs.warn && current.tableReviewGeometry === inputs.tableReviewGeometry)
      return this.context;
    this.inputs = inputs;
    this.blocks = new WeakMap;
    this.context = {
      styleResolver: createStyleEngine(inputs.styles),
      listRenderings: new Map,
      numbering: inputs.numbering === undefined ? undefined : getCachedNumberingMap(inputs.numbering),
      theme: inputs.theme,
      pageBreakRunSourceDescendants: buildPageBreakRunSourceDescendantIndex([]),
      warnPageBreakProjection: pageBreakProjectionWarn(inputs.warn),
      tableReviewGeometry: inputs.tableReviewGeometry,
      createMark: createMarkInterner(schema)
    };
    return this.context;
  }
  block(block, state, convert) {
    const known = this.blocks.get(block);
    if (known !== undefined && storyReadsHold(known.reads, state)) {
      advanceStory(known.reads, state);
      return known.nodes;
    }
    const context = this.context ?? panic("A block cache converts after its package context");
    const textBoxGroups = {
      start: state.textBoxGroups.value,
      taken: 0,
      used: false
    };
    const hyperlinks = { start: state.hyperlinks.value, taken: 0 };
    const noteOccurrences = { start: state.noteOccurrences.value, taken: 0 };
    const pairedBookmarkIds = new RecordedMembership(state.pairedBookmarkIds);
    const storyRangedCommentIds = new RecordedMembership(state.storyRangedCommentIds);
    const openStart = [...state.openCommentIds];
    const story = {
      nextTextBoxGroupId: () => {
        textBoxGroups.taken += 1;
        return `${this.salt}:${state.textBoxGroups.value++}`;
      },
      placedTextBoxGroup: () => {
        textBoxGroups.used = true;
      },
      nextHyperlinkInstanceIndex: () => {
        hyperlinks.taken += 1;
        return state.hyperlinks.value++;
      },
      nextNoteReferenceOccurrenceId: () => {
        noteOccurrences.taken += 1;
        return `source-note:${state.noteOccurrences.value++}`;
      },
      pairedBookmarkIds,
      storyRangedCommentIds,
      openCommentIds: state.openCommentIds
    };
    const blockContext = {
      listRenderings: context.listRenderings,
      numbering: context.numbering,
      theme: context.theme,
      pageBreakRunSourceDescendants: context.pageBreakRunSourceDescendants,
      warnPageBreakProjection: context.warnPageBreakProjection,
      tableReviewGeometry: context.tableReviewGeometry,
      createMark: context.createMark,
      ...story
    };
    const nodes = convert(blockContext);
    const reads = {
      textBoxGroups: { ...textBoxGroups },
      hyperlinks,
      noteOccurrences,
      pairedBookmarkIds: setReadsOf(pairedBookmarkIds),
      storyRangedCommentIds: setReadsOf(storyRangedCommentIds),
      openCommentIds: {
        start: openStart,
        end: holdsInOrder(openStart, state.openCommentIds) ? openStart : [...state.openCommentIds]
      }
    };
    sealBlockFacts(block);
    this.blocks.set(block, { nodes, reads });
    return nodes;
  }
}
function toProseDoc(document, options) {
  const paragraphs = document.package.document.content;
  const nodes = [];
  const cache = options?.blockCache;
  const packageInputs = {
    styles: options?.styles ?? document.package.styles,
    theme: options?.theme ?? document.package.theme ?? null,
    numbering: document.package.numbering,
    warn: options?.warn,
    tableReviewGeometry: options?.tableReviewGeometry
  };
  const shared = cache?.packageContext(packageInputs);
  shared?.pageBreakRunSourceDescendants.include(paragraphs);
  const styleResolver = shared?.styleResolver ?? createStyleEngine(packageInputs.styles);
  const salt = cache?.salt ?? options?.textBoxGroupSalt ?? newTextBoxGroupSalt();
  const storyMarkers = cache?.storyMarkers(paragraphs) ?? {
    pairedBookmarkIds: collectPairedBookmarkIds(paragraphs),
    rangedCommentIds: rangedCommentIds(paragraphs)
  };
  const story = {
    textBoxGroups: { value: 0 },
    hyperlinks: { value: 0 },
    noteOccurrences: { value: 0 },
    pairedBookmarkIds: storyMarkers.pairedBookmarkIds,
    storyRangedCommentIds: storyMarkers.rangedCommentIds,
    openCommentIds: new Set
  };
  const conversionContext = {
    listRenderings: shared?.listRenderings ?? new Map,
    numbering: shared?.numbering ?? (packageInputs.numbering === undefined ? undefined : getCachedNumberingMap(packageInputs.numbering)),
    theme: shared?.theme ?? packageInputs.theme,
    nextTextBoxGroupId: textBoxGroupIdsFrom(salt, story.textBoxGroups),
    nextHyperlinkInstanceIndex: () => story.hyperlinks.value++,
    nextNoteReferenceOccurrenceId: () => `source-note:${story.noteOccurrences.value++}`,
    pairedBookmarkIds: story.pairedBookmarkIds,
    pageBreakRunSourceDescendants: shared?.pageBreakRunSourceDescendants ?? buildPageBreakRunSourceDescendantIndex(paragraphs),
    storyRangedCommentIds: story.storyRangedCommentIds,
    openCommentIds: story.openCommentIds,
    warnPageBreakProjection: shared?.warnPageBreakProjection ?? pageBreakProjectionWarn(options?.warn),
    createMark: shared?.createMark ?? createMarkInterner(schema),
    tableReviewGeometry: packageInputs.tableReviewGeometry
  };
  const convertBodyBlocks = (blocks) => {
    const out = [];
    for (const block of blocks) {
      switch (block.type) {
        case "paragraph":
          out.push(...cache === undefined ? convertParagraphWithTextBoxes(block, styleResolver, {
            textBoxGroupId: conversionContext.nextTextBoxGroupId(),
            context: conversionContext
          }) : cache.block(block, story, (context) => convertParagraphWithTextBoxes(block, styleResolver, {
            textBoxGroupId: context.nextTextBoxGroupId(),
            context
          })));
          break;
        case "table":
          out.push(...cache === undefined ? [convertTable(block, styleResolver, conversionContext)] : cache.block(block, story, (context) => [
            convertTable(block, styleResolver, context)
          ]));
          break;
        case "blockSdt":
          out.push(convertBlockSdt(block, convertBodyBlocks));
          break;
        case "blockCustomXml":
          out.push(convertBlockCustomXml(block, convertBodyBlocks));
          break;
        case "preservedBlock":
          out.push(convertPreservedBlock(block));
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
          out.push(convertBlockBookmarkBoundary(block));
          break;
        case "commentRangeStart":
        case "commentRangeEnd":
          out.push(convertBlockCommentRangeBoundary(block, conversionContext.openCommentIds));
          break;
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          out.push(convertBlockMoveRangeBoundary(block));
          break;
        default: {
          const unsupported = block;
          panic(`Unsupported block content: ${JSON.stringify(unsupported)}`);
        }
      }
    }
    return out;
  };
  nodes.push(...convertBodyBlocks(paragraphs));
  if (nodes.length === 0) {
    nodes.push(schema.node("paragraph", {}, []));
  }
  const suggestedComments = suggestedCommentIdsOf(document);
  if (suggestedComments.size > 0) {
    for (const [index, node] of nodes.entries())
      nodes[index] = withSuggestedCommentMarks(node, suggestedComments);
  }
  const finalSectionStart = document.package.document.sections?.at(-1)?.properties.sectionStart ?? null;
  const adjustLineHeightInTable = document.package.settings?.adjustLineHeightInTable === true;
  const doNotUseIndentAsNumberingTabStop = document.package.settings?.doNotUseIndentAsNumberingTabStop === true;
  const pmDoc = stampNumberedRefFieldBaselines(schema.node("doc", {
    [PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR]: getDocumentParagraphPropertySourceContract(document) ?? null,
    _finalSectionStart: finalSectionStart,
    _adjustLineHeightInTable: adjustLineHeightInTable,
    _doNotUseIndentAsNumberingTabStop: doNotUseIndentAsNumberingTabStop
  }, [
    ...cache === undefined ? continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks(nodes) : continueSourceCarrierIdentitiesKeeping(nodes, cache.carriers)
  ]));
  const invalid = "Document conversion produced an invalid ProseMirror document";
  if (cache === undefined)
    assertValidProseMirrorDocument(pmDoc, invalid);
  else
    cache.validated = assertValidProseMirrorDocumentKeeping(pmDoc, invalid, cache.validated);
  markupViewSources.set(pmDoc, {
    document,
    options: {
      ...packageInputs.styles === undefined ? {} : { styles: packageInputs.styles },
      theme: packageInputs.theme,
      ...cache === undefined ? {} : { blockCache: cache },
      textBoxGroupSalt: salt
    }
  });
  return pmDoc;
}
var suggestedCommentIdsOf = (document) => {
  const suggested = new Map;
  for (const comment of document.package.document.comments ?? [])
    if (comment.suggestionId !== undefined)
      suggested.set(comment.id, comment.suggestionId);
  return suggested;
};
var withSuggestedCommentMarks = (node, suggested) => {
  let marks = node.marks;
  for (const mark of node.marks) {
    if (mark.type.name !== "comment")
      continue;
    const suggestionId = suggested.get(mark.attrs["commentId"]);
    if (suggestionId === undefined || mark.attrs["suggestionId"] === suggestionId)
      continue;
    marks = node.type.schema.mark(mark.type, { ...mark.attrs, suggestionId }).addToSet(mark.removeFromSet(marks));
  }
  if (node.childCount === 0)
    return marks === node.marks ? node : node.mark(marks);
  const children = [];
  let changed = marks !== node.marks;
  for (let index = 0;index < node.childCount; index += 1) {
    const child = node.child(index);
    const stamped = withSuggestedCommentMarks(child, suggested);
    changed ||= stamped !== child;
    children.push(stamped);
  }
  return changed ? recreateProseNodeWithParagraphPropertySource(node, {
    content: children,
    marks
  }) : node;
};
function convertPreservedBlock(block) {
  return schema.node("preservedBlock", {
    xml: block.xml,
    readerText: block.readerText ?? null
  });
}
function convertBlockBookmarkBoundary(block) {
  return schema.node("blockBookmarkBoundary", bookmarkBoundaryAttrsFromMarker(block));
}
function convertBlockCommentRangeBoundary(block, openCommentIds) {
  if (block.type === "commentRangeStart")
    openCommentIds.add(block.id);
  else
    openCommentIds.delete(block.id);
  return schema.node(BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: block });
}
function convertBlockMoveRangeBoundary(block) {
  return schema.node(BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME, { marker: block });
}
function preservedInlineNode(content) {
  return schema.node("preservedXml", {
    xml: content.xml,
    text: content.text,
    level: PRESERVED_XML_LEVELS.inline,
    ...content.foldedListNumber ? { foldedListNumber: content.foldedListNumber } : {}
  });
}
function convertBlockSdt(blockSdt, convertBlocks) {
  const props = blockSdt.properties;
  const attrs = {
    sdtType: props.sdtType,
    alias: props.alias ?? null,
    tag: props.tag ?? null,
    id: props.id ?? null,
    lock: props.lock ?? null,
    placeholder: props.placeholder ?? null,
    showingPlaceholder: props.showingPlaceholder ?? null,
    dateFormat: props.dateFormat ?? null,
    dateValueISO: props.dateValueISO ?? null,
    listItems: props.listItems ? JSON.stringify(props.listItems) : null,
    dropdownLastValue: props.dropdownLastValue ?? null,
    checked: props.checked ?? null,
    _originallyEmpty: blockSdt.content.length === 0,
    _preserved: props.preserved ?? null,
    rawEndPropertiesXml: props.rawEndPropertiesXml ?? null,
    endProperties: props.endProperties ?? null,
    rawSdtChildrenBeforeContent: props.rawSdtChildrenBeforeContent ?? null,
    rawSdtChildrenAfterContent: props.rawSdtChildrenAfterContent ?? null
  };
  const children = convertBlocks(blockSdt.content);
  if (children.length === 0) {
    children.push(schema.node("paragraph", {}, []));
  }
  return schema.node("blockSdt", attrs, children);
}
function convertBlockCustomXml(block, convertBlocks) {
  const children = convertBlocks(block.content);
  if (children.length === 0) {
    children.push(schema.node("paragraph", {}, []));
  }
  return schema.node("blockCustomXml", {
    openingXml: block.openingXml,
    closingXml: block.closingXml,
    _originallyEmpty: block.content.length === 0,
    insertion: block.insertion ?? null,
    deletion: block.deletion ?? null
  }, children);
}
var resolveListRendering = (numPr, context) => {
  const key = `${numPr.numId}:${numPr.ilvl ?? 0}`;
  const cached = context.listRenderings.get(key);
  if (cached !== undefined)
    return cached;
  const resolved = resolveListRenderingDefinition(numPr, context.numbering);
  context.listRenderings.set(key, resolved);
  return resolved;
};
function convertParagraph(paragraph, styleResolver, context, extraRunFormatting, tableParagraphOverlay, textBoxAnchors) {
  const {
    nextHyperlinkInstanceIndex,
    pairedBookmarkIds,
    pageBreakRunSourceDescendants,
    storyRangedCommentIds,
    openCommentIds
  } = context;
  let runIdentityId = 0;
  let hyphenElementId = 0;
  const runScope = {
    nextRunIdentityId: () => runIdentityId++,
    nextHyphenElementId: () => hyphenElementId++,
    nextNoteReferenceOccurrenceId: context.nextNoteReferenceOccurrenceId,
    createMark: context.createMark
  };
  const directFormatting = paragraphFormattingWithAuthoredIndentation(paragraph);
  const { attrs, effectiveFrame } = paragraphFormattingToAttrs(paragraph, styleResolver, tableParagraphOverlay);
  if (directFormatting === undefined)
    Reflect.deleteProperty(attrs, "_originalFormatting");
  else
    attrs._originalFormatting = directFormatting;
  const numPr = effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (numPr.kind === "none" && (paragraph.formatting?.numPr?.kind === "none" || paragraph.listRendering !== undefined && context.numbering !== undefined))
    Object.assign(attrs, CLEARED_LIST_RENDERING_ATTRS);
  else if (context.numbering !== undefined && numPr?.kind === "reference") {
    Object.assign(attrs, listIndentationProvenancePatch({
      direct: paragraphIndentationFromFormatting(directFormatting),
      styleFormatting: attrs._styleResolvedFormatting,
      numberingSource: attrs.numPrFromStyle == null ? "paragraph" : "style",
      numPr: { numId: numPr.numId, ilvl: numPr.ilvl ?? 0 },
      numbering: context.numbering
    }));
    const { rendering, nextSlotOffset } = resolveListRendering(numPr, context);
    if (rendering !== null) {
      const cached = paragraph.listRendering;
      const cacheMatches = cached !== undefined && listRenderingDefinitionsMatch(cached, rendering) && (cached.markerSecondSlotOffsetTwips === undefined || cached.markerSecondSlotOffsetTwips === nextSlotOffset);
      if (!cacheMatches)
        Object.assign(attrs, CLEARED_LIST_RENDERING_ATTRS, listRenderingAttrPatch(rendering));
    } else
      Object.assign(attrs, CLEARED_LIST_RENDERING_ATTRS);
  }
  if (attrs._propertyChanges) {
    attrs._propertyChanges = attrs._propertyChanges.map((change) => {
      const previous = change.previousFormatting;
      if (!previous)
        return change;
      const inherited = styleResolver?.resolveParagraphStyle(previous.styleId ?? undefined).paragraphFormatting?.numPr;
      const sources = paragraphNumberingSourcesFromBoundary({
        numPr: previous.numPr,
        numPrFromStyle: inherited ?? previous.numPrFromStyle
      });
      const originalNumbering = effectiveParagraphNumbering(sources);
      const originalRendering = originalNumbering.kind === "reference" ? listRenderingFor(originalNumbering, context.numbering ?? null) : {};
      return {
        ...change,
        previousFormatting: {
          ...originalRendering,
          ...previous,
          numPrFromStyle: sources.numPrFromStyle === undefined ? null : paragraphNumberingAttr(sources.numPrFromStyle)
        }
      };
    });
  }
  reportParagraphPageBreakProjection({
    paragraph,
    attrs,
    effectiveFrame,
    sourceDescendants: pageBreakRunSourceDescendants,
    warn: context.warnPageBreakProjection
  });
  const inlineNodes = [];
  let inlineOffset = 0;
  let bookmarksArr;
  let emptyHyperlinks;
  let wrapperStack = [];
  let paragraphKeepsBoundaryNodes = false;
  const emitInlineNodes = (nodes, commentsAlreadyApplied = false) => {
    if (nodes.length === 0) {
      return;
    }
    const wrappedNodes = withInlineWrapperMark(nodes, wrapperStack);
    const markedNodes = commentsAlreadyApplied ? wrappedNodes : applyCommentMarks(wrappedNodes, openCommentIds);
    inlineNodes.push(...markedNodes);
    for (const node of markedNodes) {
      inlineOffset += node.nodeSize;
    }
  };
  const emitInlineNode = (node) => {
    if (!node) {
      return;
    }
    emitInlineNodes([node]);
  };
  const {
    baseFormatting: baseRunFormatting,
    baseToggleCascade: orderedToggleFormatting,
    defaultFormatting: ordinaryBaseWithDefaultCharacter,
    defaultToggleCascade: defaultCharacterStyleCascade,
    inheritedFormatting: defaultRunFormatting,
    inheritedToggleCascade: defaultToggleCascade
  } = resolveParagraphInheritedRunFormatting({
    styleId: paragraph.formatting?.styleId,
    tableRunFormatting: extraRunFormatting,
    styleResolver
  });
  const getHistoricalRunFormatting = (formatting) => {
    const hasCharacterStyle = formatting?.styleId !== undefined;
    return {
      formatting: hasCharacterStyle ? baseRunFormatting : ordinaryBaseWithDefaultCharacter,
      ...!hasCharacterStyle ? { implicitCharacterStyleApplied: true } : {},
      toggleCascade: hasCharacterStyle ? orderedToggleFormatting : defaultCharacterStyleCascade
    };
  };
  const getInheritedRunFormatting = (formatting, fieldType) => fieldType === "TOC" || formatting?.styleId !== undefined || hasDirectRunFormatting(formatting) ? getHistoricalRunFormatting(formatting) : {
    formatting: defaultRunFormatting,
    implicitCharacterStyleApplied: true,
    toggleCascade: defaultToggleCascade
  };
  const trackedRunFormattingResolvers = {
    current: getInheritedRunFormatting,
    historical: getHistoricalRunFormatting
  };
  const emitTrackedChange = (change, markType, moveKind) => {
    emitInlineNodes(convertTrackedChange(change, markType, nextHyperlinkInstanceIndex, runScope, trackedRunFormattingResolvers, styleResolver, moveKind, textBoxAnchors, wrapperStack, openCommentIds, {
      preserveSdtBoundaryOccurrences: paragraphKeepsBoundaryNodes
    }), true);
  };
  const stacked = withInlineWrapperStacks(withFieldWrapperCaptures(withLinkedPiecesInWrappers(paragraph.content)));
  visitInlineContentSlots(paragraph, ({ item }) => {
    if (keepsCommentBoundaryNodes(item))
      paragraphKeepsBoundaryNodes = true;
  });
  const emptyRanges = planEmptyRanges(stacked.map((item) => item.content), stacked.map(({ stack }) => stack));
  for (const [index, { content, stack }] of stacked.entries()) {
    wrapperStack = stack;
    const anchored = emptyRanges.anchorAt.get(index);
    if (anchored) {
      emitInlineNode(schema.node(RANGE_ANCHOR_NODE_NAME, anchored));
      continue;
    }
    if (emptyRanges.closedAt.has(index)) {
      continue;
    }
    switch (content.type) {
      case "commentRangeStart":
        openCommentIds.add(content.id);
        if (paragraphKeepsBoundaryNodes) {
          emitInlineNodes([
            schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, {
              marker: content
            })
          ], true);
        }
        break;
      case "commentRangeEnd":
        openCommentIds.delete(content.id);
        if (paragraphKeepsBoundaryNodes) {
          emitInlineNodes([
            schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, {
              marker: content
            })
          ], true);
        }
        break;
      case "commentReference":
        if (!storyRangedCommentIds.has(content.id)) {
          anchorPointComment(inlineNodes, content.id);
        }
        emitInlineNode(schema.node("commentReference", { commentId: content.id }));
        break;
      case "run":
        emitInlineNodes(convertRun(content, getInheritedRunFormatting(content.formatting), runScope, styleResolver, textBoxAnchors));
        break;
      case "hyperlink": {
        const currentHyperlinkIndex = nextHyperlinkInstanceIndex();
        const linkNodes = convertHyperlink(content, {
          getInheritedRunFormatting,
          styleResolver,
          hyperlinkIndex: currentHyperlinkIndex,
          textBoxAnchors,
          runScope,
          openCommentIds
        });
        if (linkNodes.length === 0) {
          const emptyWrapperStacks = emptyInlineWrapperStacks(content.children);
          emptyHyperlinks ??= [];
          emptyHyperlinks.push({
            offset: inlineOffset,
            ...content.href !== undefined ? { href: content.href } : {},
            ...content.anchor !== undefined ? { anchor: content.anchor } : {},
            ...content.tooltip !== undefined ? { tooltip: content.tooltip } : {},
            ...content.rId !== undefined ? { rId: content.rId } : {},
            ...content.target !== undefined ? { target: content.target } : {},
            ...content.history !== undefined ? { history: content.history } : {},
            ...content.docLocation !== undefined ? { docLocation: content.docLocation } : {},
            ...emptyWrapperStacks.length === 0 ? {} : { _docxEmptyWrapperStacks: emptyWrapperStacks }
          });
          break;
        }
        emitInlineNodes(linkNodes, true);
        break;
      }
      case "simpleField":
      case "complexField":
        emitInlineNodes([
          convertField(content, {
            getInheritedRunFormatting,
            styleResolver,
            nextHyperlinkInstanceIndex,
            runScope,
            textBoxAnchors,
            openCommentIds
          })
        ].filter((node) => node !== null), true);
        break;
      case "inlineSdt":
        emitInlineNodes([
          convertInlineSdt(content, nextHyperlinkInstanceIndex, runScope, getInheritedRunFormatting, trackedRunFormattingResolvers, styleResolver, textBoxAnchors, stack, openCommentIds)
        ].filter((node) => node !== null), true);
        break;
      case "insertion":
      case "moveTo":
        emitTrackedChange(content, "insertion", content.type === "moveTo" ? "moveTo" : null);
        break;
      case "deletion":
      case "moveFrom":
        emitTrackedChange(content, "deletion", content.type === "moveFrom" ? "moveFrom" : null);
        break;
      case "mathEquation":
        emitInlineNode(convertMathEquation(content));
        break;
      case "bookmarkStart":
        if (pairedBookmarkIds.has(content.id) || content.copyOriginAncestors !== undefined) {
          emitInlineNode(schema.node("bookmarkBoundary", bookmarkBoundaryAttrsFromMarker(content)));
          break;
        }
        if (!bookmarksArr) {
          bookmarksArr = [];
        }
        bookmarksArr.push({ id: content.id, name: content.name });
        break;
      case "bookmarkEnd":
        if (pairedBookmarkIds.has(content.id) || content.copyOriginAncestors !== undefined) {
          emitInlineNode(schema.node("bookmarkBoundary", bookmarkBoundaryAttrsFromMarker(content)));
        }
        break;
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        emitInlineNode(schema.node(MOVE_RANGE_BOUNDARY_NODE_NAME, { marker: content }));
        break;
      case "preservedInline":
        emitInlineNode(preservedInlineNode(content));
        break;
      default: {
        const unsupported = content;
        panic(`Unsupported paragraph content: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  if (extraRunFormatting !== undefined || inlineNodes.length > 0) {
    if (extraRunFormatting !== undefined) {
      attrs._tableRunFormatting = extraRunFormatting;
    }
    if (defaultRunFormatting) {
      attrs.defaultTextFormatting = defaultRunFormatting;
    } else {
      delete attrs.defaultTextFormatting;
    }
  }
  if (bookmarksArr) {
    attrs.bookmarks = bookmarksArr;
  }
  if (emptyHyperlinks) {
    attrs._emptyHyperlinks = emptyHyperlinks;
  }
  return createProseParagraphWithPropertySource(schema.nodes["paragraph"], paragraph, {
    attrs,
    content: continueSourceCarrierIdentitiesAcrossRevisions(inlineNodes)
  });
}
function applyCommentMarks(nodes, commentIds) {
  if (commentIds.size === 0) {
    return nodes;
  }
  const commentMarkType = schema.marks["comment"];
  if (!commentMarkType) {
    return nodes;
  }
  const commentMarks = [...commentIds].toSorted((left, right) => left - right).map((commentId) => commentMarkType.create({ commentId }));
  return nodes.map((node) => {
    if (!node.isInline) {
      return node;
    }
    let marks = node.marks;
    for (const commentMark of commentMarks) {
      marks = commentMark.addToSet(marks);
    }
    return node.mark(marks);
  });
}
function anchorPointComment(nodes, commentId) {
  const commentMark = schema.marks["comment"]?.create({
    commentId,
    point: true
  });
  if (!commentMark) {
    return;
  }
  for (let index = nodes.length - 1;index >= 0; index--) {
    const node = nodes[index];
    if (!node?.isText) {
      continue;
    }
    nodes[index] = node.mark(commentMark.addToSet(node.marks));
    return;
  }
}
var withTrackedRunMark = (node, mark, ancestor) => {
  if (node.type.name === INLINE_CONTENT_CONTROL_NODE_NAME) {
    const marked = [];
    for (let index = 0;index < node.childCount; index += 1) {
      marked.push(withTrackedRunMark(node.child(index), mark, ancestor));
    }
    return recreateProseNodeWithParagraphPropertySource(node, {
      attrs: withEnclosingRevision(node, ancestor.revisionId) ?? node.attrs,
      content: marked
    });
  }
  const nestedMark = node.marks.find(({ type }) => type.name === "insertion" || type.name === "deletion");
  if (nestedMark) {
    const nestedAttrs = expectTrackedChangeMarkAttrs(nestedMark);
    const updatedMark = schema.mark(nestedMark.type.name, {
      ...nestedMark.attrs,
      _docxRevisionAncestors: [
        ancestor,
        ...nestedAttrs._docxRevisionAncestors ?? []
      ]
    });
    return node.mark(updatedMark.addToSet(node.marks));
  }
  if (trackedRunInlineAtomDisposition(node) === "outside-wrapper") {
    panic(`Inline atom ${JSON.stringify(node.type.name)} cannot occur in a tracked-run wrapper`);
  }
  if (canCarryTrackedRunMark(node)) {
    return node.mark(mark.addToSet(node.marks));
  }
  return node;
};
var suggestionProvenanceOf = ({
  suggestionId
}) => suggestionId === undefined ? {} : { provenance: "suggested", suggestionId };
var suggestedRevisionInfo = (info) => info.suggestionId === undefined ? info : { ...info, provenance: "suggested" };
var runPropertyChangeMark = (changes) => {
  const suggestionIds = new Set(changes.map(({ info }) => info.suggestionId));
  const [suggestionId] = suggestionIds;
  return schema.mark("runPropertyChange", {
    changes: [...changes],
    ...suggestionIds.size === 1 && suggestionId !== undefined ? { provenance: "suggested", suggestionId } : {}
  });
};
var keepsCommentBoundaryNodes = (item) => item.type === "inlineSdt" || item.type === "hyperlink" && withInlineWrapperStacks(item.children).some(({ content }) => content.type === "commentRangeStart" || content.type === "commentRangeEnd");
function convertTrackedChange(change, markType, nextHyperlinkInstanceIndex, runScope, runFormattingResolvers, styleResolver, moveKind, textBoxAnchors, wrappedBy, openCommentIds, options = {}) {
  const nodes = [];
  const preserveParentBoundaryOwnership = options.preserveParentBoundaryOwnership ?? true;
  const commentRangeBoundaries = [];
  const commentsOpenBeforeRevision = new Set(openCommentIds);
  const recordCommentBoundary = (type, commentId, owner) => {
    commentRangeBoundaries.push({
      type,
      commentId,
      owner: trackedCommentBoundaryOwner({
        boundaries: commentRangeBoundaries,
        type,
        commentId,
        fallback: owner
      })
    });
  };
  const getTrackedRunFormatting = markType === "deletion" ? runFormattingResolvers.historical : runFormattingResolvers.current;
  const stacked = withInlineWrapperStacks(change.content);
  let keepsBoundaryNodes = false;
  if (options.preserveSdtBoundaryOccurrences === undefined) {
    visitInlineContentSlotsInContent(change.content, ({ item }) => {
      if (keepsCommentBoundaryNodes(item)) {
        keepsBoundaryNodes = true;
      }
    });
  }
  const preserveBoundaryOccurrences = options.preserveSdtBoundaryOccurrences ?? keepsBoundaryNodes;
  const emptyRanges = planEmptyRanges(stacked.map(({ content }) => content), stacked.map(({ stack }) => stack));
  for (const [index, { content: item, stack }] of stacked.entries()) {
    if (!isTrackedChangeWrapperChild(item)) {
      continue;
    }
    const itemNodes = [];
    let commentsAlreadyApplied = false;
    const anchored = emptyRanges.anchorAt.get(index);
    if (anchored) {
      itemNodes.push(schema.node(RANGE_ANCHOR_NODE_NAME, anchored));
    } else if (emptyRanges.closedAt.has(index)) {
      continue;
    } else if (item.type === "commentRangeStart") {
      openCommentIds.add(item.id);
      if (preserveBoundaryOccurrences) {
        itemNodes.push(schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: item }));
        commentsAlreadyApplied = true;
      } else {
        recordCommentBoundary("start", item.id, "revision");
      }
    } else if (item.type === "commentRangeEnd") {
      openCommentIds.delete(item.id);
      if (preserveBoundaryOccurrences) {
        itemNodes.push(schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: item }));
        commentsAlreadyApplied = true;
      } else {
        recordCommentBoundary("end", item.id, "revision");
      }
    } else if (item.type === "commentReference") {
      itemNodes.push(schema.node("commentReference", { commentId: item.id }));
    } else if (item.type === "run") {
      itemNodes.push(...convertRun(item, getTrackedRunFormatting(item.formatting), runScope, styleResolver, textBoxAnchors));
    } else if (item.type === "hyperlink") {
      const currentHyperlinkIndex = nextHyperlinkInstanceIndex();
      itemNodes.push(...convertHyperlink(item, {
        getInheritedRunFormatting: getTrackedRunFormatting,
        styleResolver,
        hyperlinkIndex: currentHyperlinkIndex,
        textBoxAnchors,
        runScope,
        openCommentIds
      }));
      commentsAlreadyApplied = true;
    } else if (item.type === "simpleField" || item.type === "complexField") {
      const fieldNode = convertField(item, {
        getInheritedRunFormatting: getTrackedRunFormatting,
        styleResolver,
        nextHyperlinkInstanceIndex,
        runScope,
        textBoxAnchors,
        openCommentIds
      });
      if (fieldNode) {
        itemNodes.push(fieldNode);
      }
      commentsAlreadyApplied = true;
    } else if (item.type === "mathEquation") {
      const mathNode = convertMathEquation(item);
      if (mathNode) {
        itemNodes.push(mathNode);
      }
    } else if (item.type === "insertion" || item.type === "deletion" || item.type === "moveFrom" || item.type === "moveTo") {
      const nestedMarkType = item.type === "insertion" || item.type === "moveTo" ? "insertion" : "deletion";
      const nestedMoveKind = item.type === "moveFrom" || item.type === "moveTo" ? item.type : null;
      itemNodes.push(...convertTrackedChange(item, nestedMarkType, nextHyperlinkInstanceIndex, runScope, runFormattingResolvers, styleResolver, nestedMoveKind, textBoxAnchors, [...wrappedBy, ...stack], openCommentIds, {
        preserveParentBoundaryOwnership,
        preserveSdtBoundaryOccurrences: preserveBoundaryOccurrences
      }));
      commentsAlreadyApplied = true;
    } else if (item.type === "inlineSdt") {
      const sdtNode = convertInlineSdt(item, nextHyperlinkInstanceIndex, runScope, getTrackedRunFormatting, runFormattingResolvers, styleResolver, textBoxAnchors, [...wrappedBy, ...stack], openCommentIds);
      if (sdtNode) {
        itemNodes.push(sdtNode);
      }
      commentsAlreadyApplied = true;
    } else if (item.type === "bookmarkStart") {
      itemNodes.push(schema.node("bookmarkBoundary", bookmarkBoundaryAttrsFromMarker(item)));
    } else if (item.type === "bookmarkEnd") {
      itemNodes.push(schema.node("bookmarkBoundary", bookmarkBoundaryAttrsFromMarker(item)));
    } else if (item.type === "moveFromRangeStart" || item.type === "moveFromRangeEnd" || item.type === "moveToRangeStart" || item.type === "moveToRangeEnd") {
      itemNodes.push(schema.node(MOVE_RANGE_BOUNDARY_NODE_NAME, { marker: item }));
    } else if (item.type === "preservedInline") {
      itemNodes.push(preservedInlineNode(item));
    } else {
      const unsupported = item;
      panic(`Unsupported tracked-run content: ${JSON.stringify(unsupported)}`);
    }
    const wrappedNodes = withInlineWrapperMark(itemNodes, stack);
    nodes.push(...commentsAlreadyApplied ? wrappedNodes : applyCommentMarks(wrappedNodes, openCommentIds));
  }
  if (preserveParentBoundaryOwnership) {
    for (const commentId of commentsOpenBeforeRevision) {
      recordCommentBoundary("start", commentId, "parent");
    }
  }
  const boundaryCommentIds = new Set(commentRangeBoundaries.map(({ commentId }) => commentId));
  for (const commentId of boundaryCommentIds) {
    if (openCommentIds.has(commentId)) {
      recordCommentBoundary("end", commentId, "parent");
    }
  }
  const mark = schema.marks[markType].create({
    revisionId: change.info.id,
    author: change.info.author,
    date: change.info.date ?? null,
    utcDate: change.info.utcDate?.value ?? null,
    initials: change.info.initials ?? null,
    ...change.info.suggestionId === undefined ? {} : { provenance: "suggested", suggestionId: change.info.suggestionId },
    moveKind,
    _docxOuterWrapperCount: wrappedBy.length,
    _docxResolutionJoins: change.resolutionJoins ?? null,
    _docxCommentRangeBoundaries: commentRangeBoundaries.length > 0 ? commentRangeBoundaries : undefined,
    ...markType === "deletion" ? { _historicalFormatting: true } : {}
  });
  const ancestor = {
    type: change.type,
    revisionId: change.info.id,
    author: change.info.author,
    ...change.info.date ? { date: change.info.date } : {},
    ...change.info.utcDate ? { utcDate: change.info.utcDate.value } : {},
    ...change.info.initials ? { initials: change.info.initials } : {},
    outerWrapperCount: wrappedBy.length,
    ...change.resolutionJoins === undefined ? {} : { resolutionJoins: change.resolutionJoins },
    ...change.info.suggestionId === undefined ? {} : { suggestionId: change.info.suggestionId }
  };
  return nodes.map((node) => withTrackedRunMark(node, mark, ancestor));
}
function paragraphFormattingToAttrs(paragraph, styleResolver, tableParagraphOverlay) {
  const formatting = paragraphFormattingWithAuthoredIndentation(paragraph);
  const styleId = formatting?.styleId;
  const styleName = styleId ? styleResolver?.getStyle(styleId)?.name : undefined;
  const tableOfContentsLevel = tableOfContentsStyleLevel({
    styleId,
    ...styleName ? { styleName } : {}
  });
  const attrs = {};
  if (paragraph.paraId) {
    attrs.paraId = paragraph.paraId;
  }
  if (paragraph.textId) {
    attrs.textId = paragraph.textId;
  }
  if (paragraph.reviewCarrier) {
    attrs.reviewCarrier = paragraph.reviewCarrier;
  }
  if (styleId) {
    attrs.styleId = styleId;
  }
  if (tableOfContentsLevel !== undefined) {
    attrs._tableOfContentsLevel = tableOfContentsLevel;
  }
  if (formatting?.numPr) {
    attrs.numPr = paragraphNumberingAttr(formatting.numPr);
  }
  if (formatting?.numPrFromStyle) {
    attrs.numPrFromStyle = paragraphNumberingAttr(formatting.numPrFromStyle);
  }
  if (paragraph.listRendering && formatting?.numPr?.kind !== "none") {
    Object.assign(attrs, CLEARED_LIST_RENDERING_ATTRS, listRenderingAttrPatch(paragraph.listRendering));
  }
  if (formatting) {
    attrs._originalFormatting = formatting;
  }
  if (paragraph.propertyChanges && paragraph.propertyChanges.length > 0) {
    attrs._propertyChanges = paragraph.propertyChanges.map(({ previousFormatting, ...modelChange }) => {
      const change = {
        ...modelChange,
        info: suggestedRevisionInfo(modelChange.info)
      };
      if (previousFormatting === undefined) {
        return change;
      }
      const { numPr, numPrFromStyle, ...rest } = previousFormatting;
      return {
        ...change,
        previousFormatting: {
          ...rest,
          ...numPr === undefined ? {} : { numPr: paragraphNumberingAttr(numPr) },
          ...numPrFromStyle === undefined ? {} : { numPrFromStyle: paragraphNumberingAttr(numPrFromStyle) }
        }
      };
    });
  }
  if (paragraph.preservedAttributes && paragraph.preservedAttributes.length > 0) {
    attrs._preservedAttributes = paragraph.preservedAttributes;
  }
  if (paragraph.pPrMark) {
    const { info, deletion } = paragraph.pPrMark;
    attrs.pPrMark = info.suggestionId === undefined && deletion?.info.suggestionId === undefined ? paragraph.pPrMark : {
      ...paragraph.pPrMark,
      info: suggestedRevisionInfo(info),
      ...deletion === undefined ? {} : {
        deletion: {
          ...deletion,
          info: suggestedRevisionInfo(deletion.info)
        }
      }
    };
  }
  if (paragraph.markPropertyChange !== undefined) {
    const change = paragraph.markPropertyChange;
    attrs._markPropertyChange = {
      ...change,
      info: suggestedRevisionInfo(change.info)
    };
  }
  const set = (key, val) => {
    if (val !== undefined) {
      attrs[key] = val;
    }
  };
  let stylePpr;
  if (styleResolver) {
    const cascade = paragraphStyleCascadeAttrs({
      styleId,
      formatting,
      styleResolver,
      tableParagraphOverlay,
      includeParagraphMarkRunProperties: tableOfContentsLevel === undefined
    });
    stylePpr = cascade.stylePpr;
    Object.assign(attrs, cascade.attrs);
  } else {
    set("alignment", formatting?.alignment);
    set("spaceBefore", formatting?.spaceBefore);
    set("spaceAfter", formatting?.spaceAfter);
    set("lineSpacing", formatting?.lineSpacing);
    set("lineSpacingRule", formatting?.lineSpacingRule);
    set("lineSpacingExplicit", lineSpacingProvenanceFromSpacing(formatting));
    set("snapToGrid", formatting?.snapToGrid);
    set("spacingExplicit", formatting?.spacingExplicit);
    set("indentLeft", formatting?.indentLeft);
    set("indentRight", formatting?.indentRight);
    set("indentFirstLine", formatting?.indentFirstLine);
    set("hangingIndent", formatting?.hangingIndent);
    set("borders", formatting?.borders);
    set("shading", formatting?.shading);
    set("tabs", formatting?.tabs);
    set("kinsoku", formatting?.kinsoku);
    set("autoSpaceDE", formatting?.autoSpaceDE);
    set("autoSpaceDN", formatting?.autoSpaceDN);
    set("overflowPunctuation", formatting?.overflowPunctuation);
    set("suppressAutoHyphens", formatting?.suppressAutoHyphens);
    set("pageBreakBefore", formatting?.pageBreakBefore);
    set("keepNext", formatting?.keepNext);
    set("keepLines", formatting?.keepLines);
    set("widowControl", formatting?.widowControl);
    set("runInWithNext", formatting?.runInWithNext);
    set("outlineLevel", formatting?.outlineLevel);
    set("direction", directionFromBidi(formatting?.bidi));
    set("defaultTextFormatting", stripParagraphMarkOnlyFormatting(resolveTextFormatting(formatting?.runProperties, styleResolver) ?? {}));
  }
  if (paragraph.sectionProperties) {
    attrs._sectionProperties = paragraph.sectionProperties;
  }
  if (paragraph.instructionContinues) {
    attrs._instructionContinues = true;
  }
  if (paragraph.renderedPageBreakBefore) {
    attrs.renderedPageBreakBefore = true;
  }
  const beforeAutospacing = formatting?.beforeAutospacing ?? stylePpr?.beforeAutospacing;
  const afterAutospacing = formatting?.afterAutospacing ?? stylePpr?.afterAutospacing;
  if (beforeAutospacing || afterAutospacing) {
    const base = {};
    if (beforeAutospacing) {
      setAutospacingBaseValue(base, "before", attrs.spaceBefore);
    }
    if (afterAutospacing) {
      setAutospacingBaseValue(base, "after", attrs.spaceAfter);
    }
    attrs._autospacingBase = base;
  }
  return {
    attrs,
    effectiveFrame: formatting?.frame === undefined ? stylePpr?.frame : { ...stylePpr?.frame, ...formatting.frame }
  };
}
function resolveTableStyleConditional(styleResolver, tableStyleId, conditionType) {
  if (!styleResolver || !tableStyleId) {
    return;
  }
  const style = styleResolver.getStyle(tableStyleId);
  if (!style?.tblStylePr) {
    return;
  }
  const conditional = style.tblStylePr.find((p) => p.type === conditionType);
  if (!conditional) {
    return;
  }
  const runPropsFromPpr = conditional.pPr?.runProperties ? resolveRunFormattingWithoutDefaults(conditional.pPr.runProperties, styleResolver) : undefined;
  const resolvedRpr = conditional.rPr ? resolveRunFormattingWithoutDefaults(conditional.rPr, styleResolver) : undefined;
  const mergedRunProps = mergeTextFormatting(runPropsFromPpr, resolvedRpr);
  const paragraphOverlay = extractTableParagraphOverlay(conditional.pPr);
  const result = {};
  if (conditional.tcPr) {
    result.tcPr = conditional.tcPr;
  }
  if (conditional.trPr) {
    result.trPr = conditional.trPr;
  }
  if (mergedRunProps) {
    result.rPr = mergedRunProps;
  }
  if (paragraphOverlay) {
    result.pPr = paragraphOverlay;
  }
  return result;
}
function resolveTableBaseStyle(styleResolver, tableStyleId) {
  if (!styleResolver || !tableStyleId) {
    return;
  }
  const style = styleResolver.getStyle(tableStyleId);
  if (!style) {
    return;
  }
  const runPropsFromPpr = style.pPr?.runProperties ? resolveRunFormattingWithoutDefaults(style.pPr.runProperties, styleResolver) : undefined;
  const resolvedRpr = style.rPr ? resolveRunFormattingWithoutDefaults(style.rPr, styleResolver) : undefined;
  const mergedRunProps = mergeTextFormatting(runPropsFromPpr, resolvedRpr);
  const paragraphOverlay = extractTableParagraphOverlay(style.pPr);
  const result = {};
  if (style.tcPr) {
    result.tcPr = style.tcPr;
  }
  if (style.trPr) {
    result.trPr = style.trPr;
  }
  if (mergedRunProps) {
    result.rPr = mergedRunProps;
  }
  if (paragraphOverlay) {
    result.pPr = paragraphOverlay;
  }
  return result.tcPr || result.trPr || result.rPr || result.pPr ? result : undefined;
}
function mergeConditionalStyles(base, override) {
  if (!base && !override) {
    return;
  }
  if (!base) {
    return override;
  }
  if (!override) {
    return base;
  }
  const merged = {};
  const baseTcPr = base.tcPr;
  const overrideTcPr = override.tcPr;
  if (baseTcPr || overrideTcPr) {
    const tcPr = {
      ...baseTcPr,
      ...overrideTcPr
    };
    if (baseTcPr?.borders || overrideTcPr?.borders) {
      tcPr.borders = {
        ...baseTcPr?.borders,
        ...overrideTcPr?.borders
      };
    }
    if (baseTcPr?.shading || overrideTcPr?.shading) {
      tcPr.shading = {
        ...baseTcPr?.shading,
        ...overrideTcPr?.shading
      };
    }
    if (baseTcPr?.margins || overrideTcPr?.margins) {
      tcPr.margins = {
        ...baseTcPr?.margins,
        ...overrideTcPr?.margins
      };
    }
    merged.tcPr = tcPr;
  }
  if (base.trPr || override.trPr) {
    merged.trPr = {
      ...base.trPr,
      ...override.trPr
    };
  }
  const mergedRPr = mergeTextFormatting(base.rPr, override.rPr);
  if (mergedRPr) {
    merged.rPr = mergedRPr;
  }
  const mergedPPr = mergeParagraphFormatting(base.pPr, override.pPr);
  if (mergedPPr) {
    merged.pPr = mergedPPr;
  }
  return merged;
}
function resolveTextFormatting(formatting, styleResolver) {
  if (!formatting) {
    return styleResolver?.resolveRunStyle(null);
  }
  if (!styleResolver) {
    return formatting;
  }
  const styleFormatting = styleResolver.resolveRunStyle(formatting.styleId);
  return mergeTextFormatting(styleFormatting, formatting);
}
function convertTable(source, styleResolver, context) {
  const table = context.tableReviewGeometry === "physical" ? tableWithPhysicalColumns(source) : source;
  const rowSpanMap = calculateRowSpans(table);
  const columnWidths = table.columnWidths;
  const totalWidth = columnWidths?.reduce((sum, w) => sum + w, 0) ?? 0;
  const tableStyleId = table.formatting?.styleId;
  const tableStyle = tableStyleId ? styleResolver?.getStyle(tableStyleId) : undefined;
  const fallbackTableStyle = tableStyle ? undefined : styleResolver?.getDefaultTableStyle();
  const look = resolveTableLook(table.formatting?.look ?? tableStyle?.tblPr?.look ?? fallbackTableStyle?.tblPr?.look);
  const conditionalTableStyleId = tableStyle?.styleId ?? fallbackTableStyle?.styleId;
  const resolvedTableBorders = table.formatting?.borders ?? tableStyle?.tblPr?.borders ?? fallbackTableStyle?.tblPr?.borders;
  const fallbackTableIndent = fallbackTableStyle?.tblPr?.indent;
  const resolvedTableIndent = table.formatting?.indent ?? tableStyle?.tblPr?.indent ?? (fallbackTableIndent?.value === 0 ? undefined : fallbackTableIndent);
  const resolvedTableJustification = tableStyle?.tblPr?.justification ?? fallbackTableStyle?.tblPr?.justification;
  const resolvedTableBidi = table.formatting?.bidi ?? tableStyle?.tblPr?.bidi ?? fallbackTableStyle?.tblPr?.bidi;
  const tableCellMargins = table.formatting?.cellMargins ?? tableStyle?.tblPr?.cellMargins ?? fallbackTableStyle?.tblPr?.cellMargins;
  const cellMarginsAttr = tableCellMargins === undefined ? undefined : cellMarginsToAttrs(tableCellMargins);
  const attrs = {};
  if (table.formatting?.styleId) {
    attrs.styleId = table.formatting.styleId;
  }
  if (table.formatting?.width?.value !== undefined) {
    attrs.width = table.formatting.width.value;
  }
  if (table.formatting?.width?.type) {
    attrs.widthType = table.formatting.width.type;
  }
  if (table.formatting?.justification) {
    attrs.justification = table.formatting.justification;
  }
  if (columnWidths) {
    attrs.columnWidths = columnWidths;
    if (table.omittedColumnWidthIndices !== undefined)
      attrs._omittedColumnWidths = {
        columnCount: columnWidths.length,
        indices: table.omittedColumnWidthIndices
      };
  }
  if (table.formatting?.floating) {
    attrs.floating = table.formatting.floating;
  }
  if (cellMarginsAttr) {
    attrs.cellMargins = cellMarginsAttr;
    attrs._resolvedCellMargins = cellMarginsAttr;
  }
  if (table.formatting?.look) {
    attrs.look = table.formatting.look;
  }
  if (table.formatting?.borders) {
    attrs.borders = table.formatting.borders;
  }
  if (resolvedTableIndent) {
    attrs._resolvedIndent = resolvedTableIndent;
  }
  if (resolvedTableJustification) {
    attrs._resolvedJustification = resolvedTableJustification;
  }
  if (resolvedTableBidi !== undefined) {
    attrs._resolvedBidi = resolvedTableBidi;
  }
  attrs._originalFormatting = table.formatting ?? {};
  if (table.propertyChanges && table.propertyChanges.length > 0) {
    attrs.tblPrChange = [...table.propertyChanges];
  }
  if (table.bookmarks && table.bookmarks.length > 0) {
    attrs._bookmarks = table.bookmarks;
  }
  if (hasSinkChildren(table.preserved)) {
    attrs._preserved = table.preserved;
  }
  if (table.carrierStack?.length)
    attrs.carrierStack = table.carrierStack;
  const conditionalStyles = {};
  const setCS = (key, type) => {
    const val = resolveTableStyleConditional(styleResolver, conditionalTableStyleId, type);
    if (val) {
      conditionalStyles[key] = val;
    }
  };
  setCS("wholeTable", "wholeTable");
  const wholeTableStyle = mergeConditionalStyles(resolveTableBaseStyle(styleResolver, conditionalTableStyleId), conditionalStyles.wholeTable);
  if (wholeTableStyle) {
    conditionalStyles.wholeTable = wholeTableStyle;
  }
  setCS("firstRow", "firstRow");
  setCS("lastRow", "lastRow");
  setCS("firstCol", "firstCol");
  setCS("lastCol", "lastCol");
  setCS("band1Horz", "band1Horz");
  setCS("band2Horz", "band2Horz");
  setCS("band1Vert", "band1Vert");
  setCS("band2Vert", "band2Vert");
  setCS("nwCell", "nwCell");
  setCS("neCell", "neCell");
  setCS("swCell", "swCell");
  setCS("seCell", "seCell");
  const totalRows = table.rows.length;
  const headerRows = tableStyleHeaderRows({
    look,
    totalRows,
    repeats: (index) => table.rows[index]?.formatting?.header === true
  });
  const gridColumnCount = columnWidths?.length ?? 0;
  const totalColumns = gridColumnCount > 0 ? gridColumnCount : countTableColumns(table.rows);
  const mapWidth = table.rows.some((row) => row.cells.length === 0) ? Math.max(countTableColumns(table.rows), totalColumns) : countTableColumns(table.rows);
  const rowTableBordersByRow = table.rows.map((row) => {
    const exceptions = row.tablePropertyExceptions;
    return exceptions?.borders === undefined ? resolvedTableBorders : { ...resolvedTableBorders, ...exceptions.borders };
  });
  const rows = table.rows.map((row, rowIndex) => {
    passPreservedCommentRanges(table.preserved, { at: rowIndex, childCount: table.rows.length }, context.openCommentIds);
    const isFirstRowStyled = rowIndex === 0 && look.firstRow;
    let rowConditionalStyle;
    for (const region of tableRowStyleRegions({
      look,
      rowIndex,
      totalRows,
      headerRows,
      rowConditionalFormat: row.formatting?.conditionalFormat
    })) {
      rowConditionalStyle = mergeConditionalStyles(rowConditionalStyle, conditionalStyles[region]);
    }
    const resolvedRowHeader = rowConditionalStyle?.trPr?.header;
    const resolvedRowJustification = rowConditionalStyle?.trPr?.justification;
    const exceptions = row.tablePropertyExceptions;
    const rowTableBorders = rowTableBordersByRow[rowIndex];
    const rowCellMargins = rowExceptionCellMargins(cellMarginsAttr, exceptions?.cellMargins);
    return convertTableRow(row, styleResolver, context, isFirstRowStyled, columnWidths, totalWidth, conditionalStyles, headerRows, look, rowTableBorders, rowIndex, totalRows, totalColumns, mapWidth, rowSpanMap, rowCellMargins, resolvedRowJustification, table.rows, rowTableBordersByRow, resolvedRowHeader);
  });
  passPreservedCommentRanges(table.preserved, { at: table.rows.length, childCount: table.rows.length }, context.openCommentIds);
  return schema.node("table", attrs, rows);
}
function passPreservedCommentRanges(preserved, gap, openCommentIds) {
  for (const marker of preservedCommentRangeMarkersAt(preserved?.children, gap)) {
    if (marker.type === "commentRangeStart")
      openCommentIds.add(marker.id);
    else
      openCommentIds.delete(marker.id);
  }
}
function countTableColumns(rows) {
  let maxColumns = 0;
  for (const row of rows) {
    let rowColumns = row.formatting?.gridBefore ?? 0;
    for (const cell of row.cells) {
      rowColumns += cell.formatting?.gridSpan ?? 1;
    }
    rowColumns += row.formatting?.gridAfter ?? 0;
    maxColumns = Math.max(maxColumns, rowColumns);
  }
  return maxColumns;
}
function createOmittedGridSlotCell({
  colspan,
  slot,
  columnWidths,
  totalWidth,
  startColumn
}) {
  const attrs = { colspan, rowspan: 1, _omittedGridSlot: slot };
  if (columnWidths && totalWidth && totalWidth > 0) {
    const slotWidth = columnWidths.slice(startColumn, startColumn + colspan).reduce((sum, width) => sum + width, 0);
    attrs.width = Math.round(slotWidth / totalWidth * 100);
    attrs.widthType = "pct";
  }
  return schema.node("tableCell", attrs, [schema.node("paragraph")]);
}
function convertTableRow(row, styleResolver, context, isHeaderRow, columnWidths, totalWidth, conditionalStyles, headerRows = 0, tableLook, tableBorders, rowIndex, totalRows, totalColumns, mapWidth, rowSpanMap, defaultCellMargins, resolvedJustification, tableRows, rowTableBordersByRow, resolvedHeader) {
  const attrsWithoutStructuralChange = {
    isHeader: row.formatting?.header ?? resolvedHeader ?? false
  };
  if (resolvedHeader !== undefined) {
    attrsWithoutStructuralChange._resolvedHeader = resolvedHeader;
  }
  if (row.formatting?.height?.value !== undefined) {
    attrsWithoutStructuralChange.height = row.formatting.height.value;
  }
  if (row.formatting?.heightRule) {
    attrsWithoutStructuralChange.heightRule = row.formatting.heightRule;
  }
  if (row.formatting?.hidden !== undefined) {
    attrsWithoutStructuralChange.hidden = row.formatting.hidden;
  }
  if (resolvedJustification) {
    attrsWithoutStructuralChange._resolvedJustification = resolvedJustification;
  }
  if (row.formatting) {
    attrsWithoutStructuralChange._originalFormatting = row.formatting;
  }
  if (row.tablePropertyExceptions) {
    attrsWithoutStructuralChange._tablePropertyExceptions = row.tablePropertyExceptions;
  }
  if (row.tablePropertyExceptionChanges && row.tablePropertyExceptionChanges.length > 0) {
    attrsWithoutStructuralChange.tblPrExChange = [
      ...row.tablePropertyExceptionChanges
    ];
  }
  if (row.propertyChanges && row.propertyChanges.length > 0) {
    attrsWithoutStructuralChange.trPrChange = [...row.propertyChanges];
  }
  if (row.preservedAttributes && row.preservedAttributes.length > 0) {
    attrsWithoutStructuralChange._preservedAttributes = row.preservedAttributes;
  }
  if (row.bookmarks && row.bookmarks.length > 0) {
    attrsWithoutStructuralChange._bookmarks = row.bookmarks;
  }
  if (row.moveRangeMarkers?.length)
    attrsWithoutStructuralChange._moveRangeMarkers = row.moveRangeMarkers;
  if (row.contentControls && row.contentControls.length > 0) {
    attrsWithoutStructuralChange.contentControls = row.contentControls;
  }
  if (row.carrierStack?.length)
    attrsWithoutStructuralChange.carrierStack = row.carrierStack;
  if (hasSinkChildren(row.preserved)) {
    attrsWithoutStructuralChange._preserved = row.preserved;
  }
  let attrs = attrsWithoutStructuralChange;
  const rowStructuralChange = row.structuralChange;
  if (rowStructuralChange) {
    const revision = {
      revisionId: rowStructuralChange.info.id,
      author: rowStructuralChange.info.author,
      date: rowStructuralChange.info.date ?? null,
      ...rowStructuralChange.info.utcDate ? { utcDate: rowStructuralChange.info.utcDate.value } : {},
      ...rowStructuralChange.info.initials ? { initials: rowStructuralChange.info.initials } : {},
      ...suggestionProvenanceOf(rowStructuralChange.info)
    };
    switch (rowStructuralChange.type) {
      case "tableRowInsertion":
        attrs = { ...attrsWithoutStructuralChange, trIns: revision };
        break;
      case "tableRowDeletion":
        attrs = { ...attrsWithoutStructuralChange, trDel: revision };
        break;
      case "tableCellInsertion":
      case "tableCellDeletion":
      case "tableCellMerge":
        break;
      default: {
        const unsupported = rowStructuralChange;
        panic(`Unsupported table row structural change: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  const numCells = row.cells.length;
  const gridBefore = row.formatting?.gridBefore ?? 0;
  const gridAfter = row.formatting?.gridAfter ?? 0;
  const isFirstRow = rowIndex === 0;
  const isLastRow = rowIndex === (totalRows ?? 1) - 1;
  const rowCnf = row.formatting?.conditionalFormat;
  const totalCols = totalColumns != null && totalColumns > 0 ? totalColumns : Math.max(numCells, 1);
  const effectiveCells = row.cells;
  let colIndex = gridBefore;
  const cells = [];
  if (gridBefore > 0) {
    cells.push(createOmittedGridSlotCell({
      colspan: gridBefore,
      slot: "before",
      columnWidths,
      totalWidth,
      startColumn: 0
    }));
  }
  for (const [cellIndex, cellIndex_item] of effectiveCells.entries()) {
    passPreservedCommentRanges(row.preserved, { at: cellIndex, childCount: effectiveCells.length }, context.openCommentIds);
    const cell = cellIndex_item;
    const colspan = cell.formatting?.gridSpan ?? 1;
    const rowSpanKey = `${rowIndex ?? 0}-${colIndex}`;
    const rowSpanInfo = rowSpanMap?.get(rowSpanKey);
    const shouldSkip = rowSpanInfo?.skip ?? false;
    const calculatedRowSpan = rowSpanInfo?.rowSpan ?? 1;
    const preserveVMergeRestart = rowSpanInfo?.preserveVMergeRestart ?? false;
    let gridWidth;
    if (columnWidths && totalWidth && totalWidth > 0) {
      let cellWidthTwips = 0;
      for (let i = 0;i < colspan && colIndex + i < columnWidths.length; i++) {
        cellWidthTwips += columnWidths[colIndex + i] ?? 0;
      }
      gridWidth = Math.round(cellWidthTwips / totalWidth * 100);
    }
    colIndex += colspan;
    if (shouldSkip) {
      continue;
    }
    const isFirstCol = colIndex - colspan === 0;
    const isLastCol = colIndex === totalCols;
    let cellConditionalStyle;
    for (const region of tableCellStyleRegions({
      look: tableLook ?? resolveTableLook(undefined),
      rowIndex: rowIndex ?? 0,
      totalRows: totalRows ?? 1,
      headerRows,
      column: colIndex - colspan,
      colspan,
      totalColumns: totalCols,
      rowConditionalFormat: rowCnf,
      cellConditionalFormat: cell.formatting?.conditionalFormat
    })) {
      cellConditionalStyle = mergeConditionalStyles(cellConditionalStyle, conditionalStyles?.[region]);
    }
    const continuationCells = rowSpanInfo?.continuationCells;
    const cellColumnStart = colIndex - colspan;
    let vMergeContinuationRowBorders;
    if (continuationCells && continuationCells.length > 0) {
      vMergeContinuationRowBorders = [];
      for (let continuationIndex = 0;continuationIndex < continuationCells.length; continuationIndex++) {
        const continuationCell = continuationCells[continuationIndex];
        const memberRowIndex = (rowIndex ?? 0) + 1 + continuationIndex;
        const memberRowCnf = tableRows?.[memberRowIndex]?.formatting?.conditionalFormat;
        let memberConditionalStyle;
        for (const region of tableCellStyleRegions({
          look: tableLook ?? resolveTableLook(undefined),
          rowIndex: memberRowIndex,
          totalRows: totalRows ?? 1,
          headerRows,
          column: cellColumnStart,
          colspan,
          totalColumns: totalCols,
          rowConditionalFormat: memberRowCnf,
          cellConditionalFormat: continuationCell.formatting?.conditionalFormat
        })) {
          memberConditionalStyle = mergeConditionalStyles(memberConditionalStyle, conditionalStyles?.[region]);
        }
        vMergeContinuationRowBorders.push(resolveEffectiveTableCellFormatting({
          directFormatting: continuationCell.formatting,
          styleFormatting: memberConditionalStyle?.tcPr,
          wholeTableStyleFormatting: conditionalStyles?.wholeTable?.tcPr,
          tableBorders: rowTableBordersByRow?.[memberRowIndex] ?? tableBorders,
          position: {
            isFirstRow: memberRowIndex === 0,
            isLastRow: memberRowIndex === (totalRows ?? 1) - 1,
            isFirstColumn: isFirstCol,
            isLastColumn: isLastCol
          },
          gridWidthPercent: undefined,
          defaultMargins: undefined,
          theme: context.theme
        }).borders);
      }
    }
    cells.push(convertTableCell({
      cell,
      styleResolver,
      context,
      isHeader: isHeaderRow,
      gridWidthPercent: gridWidth,
      conditionalStyle: cellConditionalStyle,
      wholeTableStyle: conditionalStyles?.wholeTable,
      tableBorders,
      position: {
        isFirstRow,
        isLastRow,
        isFirstColumn: isFirstCol,
        isLastColumn: isLastCol
      },
      calculatedRowSpan,
      preserveVMergeRestart,
      vMergeContinuationCells: continuationCells,
      vMergeContinuationRowBorders,
      defaultCellMargins
    }));
  }
  passPreservedCommentRanges(row.preserved, { at: effectiveCells.length, childCount: effectiveCells.length }, context.openCommentIds);
  const omittedAfter = Math.max(gridAfter, (mapWidth ?? 0) - colIndex, cells.length === 0 ? 1 : 0);
  if (omittedAfter > 0) {
    cells.push(createOmittedGridSlotCell({
      colspan: omittedAfter,
      slot: "after",
      columnWidths,
      totalWidth,
      startColumn: colIndex
    }));
  }
  return schema.node("tableRow", attrs, cells);
}
function convertTableCell({
  cell,
  styleResolver,
  context,
  isHeader,
  gridWidthPercent,
  conditionalStyle,
  wholeTableStyle,
  tableBorders,
  position,
  calculatedRowSpan,
  preserveVMergeRestart,
  vMergeContinuationCells,
  vMergeContinuationRowBorders,
  defaultCellMargins
}) {
  const formatting = cell.formatting;
  const rowspan = calculatedRowSpan ?? 1;
  const effectiveFormatting = resolveEffectiveTableCellFormatting({
    directFormatting: formatting,
    styleFormatting: conditionalStyle?.tcPr,
    wholeTableStyleFormatting: wholeTableStyle?.tcPr,
    tableBorders,
    position,
    gridWidthPercent,
    defaultMargins: defaultCellMargins,
    theme: context.theme
  });
  const attrs = {
    colspan: formatting?.gridSpan ?? 1,
    rowspan
  };
  if (cell.id !== undefined) {
    attrs._docxCellId = cell.id;
  }
  if (effectiveFormatting.width.type === "value") {
    attrs.width = effectiveFormatting.width.value;
    if (effectiveFormatting.width.widthType) {
      attrs.widthType = effectiveFormatting.width.widthType;
    }
    if (effectiveFormatting.width.source === "direct") {
      attrs._authoredWidth = {
        value: effectiveFormatting.width.value,
        type: effectiveFormatting.width.widthType
      };
    }
  }
  if (effectiveFormatting.verticalAlign) {
    attrs.verticalAlign = effectiveFormatting.verticalAlign;
    attrs._resolvedVerticalAlign = effectiveFormatting.verticalAlign;
  }
  if (effectiveFormatting.background.type === "color") {
    attrs.backgroundColor = effectiveFormatting.background.rgb;
    attrs._resolvedBackgroundColor = effectiveFormatting.background.rgb;
  }
  if (formatting?.textDirection) {
    attrs.textDirection = formatting.textDirection;
  }
  if (formatting?.noWrap !== undefined) {
    attrs.noWrap = formatting.noWrap;
  }
  const hideMark = formatting?.hideMark ?? conditionalStyle?.tcPr?.hideMark;
  if (hideMark !== undefined) {
    attrs.hideMark = hideMark;
  }
  if (effectiveFormatting.borders) {
    attrs.borders = effectiveFormatting.borders;
    attrs._resolvedBorders = effectiveFormatting.borders;
  }
  if (effectiveFormatting.margins) {
    attrs.margins = effectiveFormatting.margins;
    attrs._resolvedMargins = effectiveFormatting.margins;
  }
  attrs._originalFormatting = formatting ?? {};
  if (cell.propertyChanges && cell.propertyChanges.length > 0) {
    attrs.tcPrChange = [...cell.propertyChanges];
  }
  if (cell.contentControls && cell.contentControls.length > 0) {
    attrs.contentControls = cell.contentControls;
  }
  if (cell.carrierStack?.length)
    attrs.carrierStack = cell.carrierStack;
  const cellStructuralChange = cell.structuralChange;
  if (cellStructuralChange) {
    const info = {
      revisionId: cellStructuralChange.info.id,
      author: cellStructuralChange.info.author,
      date: cellStructuralChange.info.date ?? null,
      ...cellStructuralChange.info.utcDate ? { utcDate: cellStructuralChange.info.utcDate.value } : {},
      ...cellStructuralChange.info.initials ? { initials: cellStructuralChange.info.initials } : {}
    };
    const suggestion = suggestionProvenanceOf(cellStructuralChange.info);
    switch (cellStructuralChange.type) {
      case "tableCellInsertion":
        attrs.cellMarker = { kind: "ins", info: { ...info, ...suggestion } };
        break;
      case "tableCellDeletion":
        attrs.cellMarker = { kind: "del", info: { ...info, ...suggestion } };
        break;
      case "tableCellMerge":
        attrs.cellMarker = {
          kind: "merge",
          info,
          ...cellStructuralChange.verticalMerge !== undefined ? { verticalMerge: cellStructuralChange.verticalMerge } : {},
          ...cellStructuralChange.verticalMergeOriginal !== undefined ? {
            verticalMergeOriginal: cellStructuralChange.verticalMergeOriginal
          } : {}
        };
        break;
      case "tableRowInsertion":
      case "tableRowDeletion":
        break;
      default: {
        const unsupported = cellStructuralChange;
        panic(`Unsupported table cell structural change: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  if (preserveVMergeRestart) {
    attrs._preserveVMergeRestart = true;
  }
  if (vMergeContinuationCells && vMergeContinuationCells.length > 0) {
    attrs._docxVMergeContinuationCells = transportTableCellsWithParagraphPropertySources(vMergeContinuationCells);
  }
  const convertCellBlocks = (blocks) => {
    const nodes = [];
    for (const block of blocks) {
      switch (block.type) {
        case "paragraph":
          nodes.push(...convertParagraphWithTextBoxes(block, styleResolver, {
            textBoxGroupId: context.nextTextBoxGroupId(),
            context,
            ...conditionalStyle?.rPr !== undefined ? { extraRunFormatting: conditionalStyle.rPr } : {},
            ...conditionalStyle?.pPr !== undefined ? { tableParagraphOverlay: conditionalStyle.pPr } : {}
          }));
          break;
        case "table":
          nodes.push(convertTable(block, styleResolver, context));
          break;
        case "blockSdt":
          nodes.push(convertBlockSdt(block, convertCellBlocks));
          break;
        case "blockCustomXml":
          nodes.push(convertBlockCustomXml(block, convertCellBlocks));
          break;
        case "preservedBlock":
          nodes.push(convertPreservedBlock(block));
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
          nodes.push(convertBlockBookmarkBoundary(block));
          break;
        case "commentRangeStart":
        case "commentRangeEnd":
          nodes.push(convertBlockCommentRangeBoundary(block, context.openCommentIds));
          break;
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          nodes.push(convertBlockMoveRangeBoundary(block));
          break;
        default: {
          const unsupported = block;
          panic(`Unsupported table cell content: ${JSON.stringify(unsupported)}`);
        }
      }
    }
    return nodes;
  };
  const contentNodes = convertCellBlocks(cell.content);
  if (contentNodes.length === 0) {
    contentNodes.push(schema.node("paragraph", {}, []));
  }
  const nodeType = isHeader ? "tableHeader" : "tableCell";
  const cellNode = schema.node(nodeType, attrs, contentNodes);
  if (vMergeContinuationRowBorders && vMergeContinuationRowBorders.length > 0) {
    setResolvedVMergeRowBorders(cellNode, [
      effectiveFormatting.borders,
      ...vMergeContinuationRowBorders
    ]);
  }
  return cellNode;
}
function standaloneTableCellToProseMirror(cell, nodeType) {
  const nextTextBoxGroupId = createTextBoxGroupIdFactory();
  const nextHyperlinkInstanceIndex = createHyperlinkInstanceIndexAllocator();
  const nextNoteReferenceOccurrenceId = createNoteReferenceOccurrenceAllocator();
  const pageBreakRunSourceDescendants = buildPageBreakRunSourceDescendantIndex(cell.content);
  return convertTableCell({
    cell,
    styleResolver: null,
    context: {
      listRenderings: new Map,
      theme: null,
      numbering: undefined,
      nextTextBoxGroupId,
      nextHyperlinkInstanceIndex,
      nextNoteReferenceOccurrenceId,
      pairedBookmarkIds: collectPairedBookmarkIds(cell.content),
      pageBreakRunSourceDescendants,
      storyRangedCommentIds: rangedCommentIds(cell.content),
      openCommentIds: new Set,
      warnPageBreakProjection: noPageBreakProjectionWarning,
      tableReviewGeometry: undefined,
      createMark: createMarkInterner(schema)
    },
    isHeader: nodeType === "tableHeader",
    gridWidthPercent: undefined,
    conditionalStyle: undefined,
    wholeTableStyle: undefined,
    tableBorders: undefined,
    position: {},
    calculatedRowSpan: 1,
    preserveVMergeRestart: undefined,
    vMergeContinuationCells: undefined,
    defaultCellMargins: undefined
  });
}
function convertField(field, {
  getInheritedRunFormatting,
  styleResolver,
  nextHyperlinkInstanceIndex,
  runScope,
  textBoxAnchors,
  openCommentIds
}) {
  let fieldFormatting;
  let fieldPropertyChanges;
  const inlineNodes = [];
  const commentsOpenBeforeField = new Set(openCommentIds);
  const resultRuns = field.type === "complexField" ? field.fieldResult : field.content.flatMap((content) => content.type === "run" ? [content] : []);
  const appendRun = (run, into) => {
    fieldFormatting ??= run.formatting;
    fieldPropertyChanges ??= run.propertyChanges;
    into.push(...convertRun(run, getInheritedRunFormatting(run.formatting, field.fieldType), runScope, styleResolver, textBoxAnchors));
  };
  const collectFormatting = (items) => {
    for (const item of items) {
      switch (item.type) {
        case "run":
          fieldFormatting ??= item.formatting;
          fieldPropertyChanges ??= item.propertyChanges;
          break;
        case "hyperlink":
          collectFormatting(item.children);
          break;
        case "inlineWrapper":
        case "inlineSdt":
        case "insertion":
        case "deletion":
        case "moveFrom":
        case "moveTo":
          collectFormatting(item.content);
          break;
        case "simpleField":
          collectFormatting(item.content);
          break;
        case "complexField":
          collectFormatting(item.fieldResult);
          break;
        case "preservedInline":
        case "mathEquation":
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
        case "commentRangeStart":
        case "commentRangeEnd":
        case "commentReference":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        default: {
          const unsupported = item;
          panic(`Unsupported field display content: ${JSON.stringify(unsupported)}`);
        }
      }
    }
  };
  if (field.type === "simpleField") {
    for (const { content, stack } of withInlineWrapperStacks(field.content)) {
      const itemNodes = [];
      let commentsAlreadyApplied = false;
      switch (content.type) {
        case "run":
          appendRun(content, itemNodes);
          break;
        case "preservedInline":
          itemNodes.push(preservedInlineNode(content));
          break;
        case "hyperlink":
          for (const { content: child } of withInlineWrapperStacks(content.children)) {
            if (child.type === "run") {
              fieldFormatting ??= child.formatting;
              fieldPropertyChanges ??= child.propertyChanges;
            }
          }
          itemNodes.push(...convertHyperlink(content, {
            getInheritedRunFormatting: (formatting) => getInheritedRunFormatting(formatting, field.fieldType),
            styleResolver,
            hyperlinkIndex: nextHyperlinkInstanceIndex(),
            textBoxAnchors,
            runScope,
            openCommentIds
          }));
          commentsAlreadyApplied = true;
          break;
        case "insertion":
        case "deletion":
        case "moveFrom":
        case "moveTo": {
          collectFormatting(content.content);
          itemNodes.push(...convertTrackedChange(content, content.type === "insertion" || content.type === "moveTo" ? "insertion" : "deletion", nextHyperlinkInstanceIndex, runScope, {
            current: getInheritedRunFormatting,
            historical: getInheritedRunFormatting
          }, styleResolver, content.type === "moveFrom" || content.type === "moveTo" ? content.type : null, textBoxAnchors, [], openCommentIds, { preserveParentBoundaryOwnership: false }));
          commentsAlreadyApplied = true;
          break;
        }
        case "commentRangeStart":
          openCommentIds.add(content.id);
          break;
        case "commentRangeEnd":
          openCommentIds.delete(content.id);
          break;
        default:
          break;
      }
      const wrappedNodes = withInlineWrapperMark(itemNodes, stack);
      inlineNodes.push(...commentsAlreadyApplied ? wrappedNodes : applyCommentMarks(wrappedNodes, openCommentIds));
    }
  } else {
    for (const run of field.fieldResult) {
      const runNodes = [];
      appendRun(run, runNodes);
      inlineNodes.push(...runNodes);
    }
  }
  if (!fieldFormatting && field.type === "complexField" && field.fieldResult.length === 0) {
    fieldFormatting = field.formatting;
  }
  const inheritedFormatting = getInheritedRunFormatting(fieldFormatting, field.fieldType);
  const { marks } = buildRunMarks({
    runFormatting: fieldFormatting,
    inherited: inheritedFormatting,
    styleResolver,
    createMark: runScope.createMark
  });
  const createStructuredField = fieldRequiresStructuredContent(inlineNodes);
  const displayText = getInlineDisplayText(schema.node("paragraph", null, inlineNodes));
  const emptyResultRuns = displayText === "" && resultRuns.length > 0 && (field.type === "complexField" || field.content.length === resultRuns.length) && resultRuns.every((run) => run.content.every((item) => item.type === "text" && item.text === "")) ? resultRuns : undefined;
  const resultPropertyChanges = emptyResultRuns ? emptyFieldRunPropertyChanges(emptyResultRuns) : fieldPropertyChanges;
  if (!createStructuredField && resultPropertyChanges && resultPropertyChanges.length > 0) {
    marks.push(runPropertyChangeMark(resultPropertyChanges));
  }
  const fieldNode = schema.node(createStructuredField ? "structuredField" : "field", {
    fieldType: field.fieldType,
    instruction: field.instruction,
    displayText,
    fieldKind: field.type === "simpleField" ? "simple" : "complex",
    fldLock: field.fldLock ?? null,
    dirty: field.dirty ?? null,
    fieldResultIsFallback: field.type === "complexField" ? field.fieldResultIsFallback ?? null : null,
    formFieldDataXml: field.type === "complexField" ? field.formFieldDataXml ?? null : null,
    _docxEmptyResultRuns: emptyResultRuns ?? null,
    _docxFieldCode: field.type === "complexField" && field.fieldCode.length > 0 ? { instruction: field.instruction, runs: field.fieldCode } : null
  }, createStructuredField ? inlineNodes : undefined, marks);
  return createStructuredField && fieldCommentCoverage(field.type === "simpleField" ? "simple" : "complex") === "children" ? fieldNode : applyCommentMarks([fieldNode], commentsOpenBeforeField).at(0) ?? fieldNode;
}
var withInlineWrapperStacks = (content, stack = []) => content.flatMap((item) => item.type === "inlineWrapper" ? withInlineWrapperStacks(item.content, [
  ...stack,
  inlineWrapperLayer(item)
]) : [{ content: item, stack }]);
var emptyInlineWrapperStacks = (content, stack = []) => content.flatMap((item) => {
  if (item.type !== "inlineWrapper") {
    return [];
  }
  const nested = [...stack, inlineWrapperLayer(item)];
  return item.content.length === 0 ? [nested] : emptyInlineWrapperStacks(item.content, nested);
});
var withInlineWrapperMark = (nodes, stack, origin) => {
  const markType = schema.marks["inlineWrapper"];
  if (stack.length === 0 || !markType) {
    return nodes;
  }
  return nodes.map((node) => {
    if (!node.isInline) {
      return node;
    }
    const inner = node.marks.find((mark) => mark.type === markType);
    const innerAttrs = inner === undefined ? undefined : expectInlineWrapperMarkAttrs(inner);
    const layers = innerAttrs === undefined ? stack : [...stack, ...innerAttrs.stack];
    const inheritedOrigin = typeof innerAttrs?._docxHyperlinkIndex !== "number" || typeof innerAttrs._docxInsideHyperlinkStackStart !== "number" ? undefined : {
      hyperlinkIndex: innerAttrs._docxHyperlinkIndex,
      stackStart: stack.length + innerAttrs._docxInsideHyperlinkStackStart
    };
    const provenance = origin ?? inheritedOrigin;
    return node.mark(markType.create({
      stack: layers,
      ...provenance === undefined ? {} : {
        _docxHyperlinkIndex: provenance.hyperlinkIndex,
        _docxInsideHyperlinkStackStart: provenance.stackStart
      }
    }).addToSet(node.marks));
  });
};
function convertMathEquation(math) {
  return schema.node("math", {
    display: math.display,
    ommlXml: math.ommlXml,
    plainText: math.plainText || ""
  });
}
function convertInlineSdt(sdt, nextHyperlinkInstanceIndex, runScope, getInheritedRunFormatting, trackedRunFormattingResolvers, styleResolver, textBoxAnchors, wrappedBy, openCommentIds) {
  const props = sdt.properties;
  const inlineNodes = [];
  const commentsOpenBeforeSdt = new Set(openCommentIds);
  const stacked = withInlineWrapperStacks(sdt.content, wrappedBy);
  const emptyRanges = planEmptyRanges(stacked.map(({ content }) => content), stacked.map(({ stack }) => stack));
  for (const [index, { content, stack }] of stacked.entries()) {
    if (!isInlineSdtContent(content)) {
      continue;
    }
    const itemNodes = [];
    let commentsAlreadyApplied = false;
    const anchored = emptyRanges.anchorAt.get(index);
    if (anchored) {
      inlineNodes.push(...withInlineWrapperMark([schema.node(RANGE_ANCHOR_NODE_NAME, anchored)], stack));
      continue;
    }
    if (emptyRanges.closedAt.has(index)) {
      continue;
    }
    switch (content.type) {
      case "commentRangeStart":
        openCommentIds.add(content.id);
        itemNodes.push(schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: content }));
        commentsAlreadyApplied = true;
        break;
      case "commentRangeEnd":
        openCommentIds.delete(content.id);
        itemNodes.push(schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: content }));
        commentsAlreadyApplied = true;
        break;
      case "commentReference":
        itemNodes.push(schema.node("commentReference", { commentId: content.id }));
        break;
      case "run":
        itemNodes.push(...convertRun(content, getInheritedRunFormatting(content.formatting), runScope, styleResolver, textBoxAnchors));
        break;
      case "hyperlink": {
        const currentHyperlinkIndex = nextHyperlinkInstanceIndex();
        itemNodes.push(...convertHyperlink(content, {
          getInheritedRunFormatting,
          styleResolver,
          hyperlinkIndex: currentHyperlinkIndex,
          textBoxAnchors,
          runScope,
          openCommentIds
        }));
        commentsAlreadyApplied = true;
        break;
      }
      case "simpleField":
      case "complexField": {
        const fieldNode = convertField(content, {
          getInheritedRunFormatting,
          styleResolver,
          nextHyperlinkInstanceIndex,
          runScope,
          textBoxAnchors,
          openCommentIds
        });
        if (fieldNode) {
          itemNodes.push(fieldNode);
        }
        commentsAlreadyApplied = true;
        break;
      }
      case "inlineSdt": {
        const nestedSdt = convertInlineSdt(content, nextHyperlinkInstanceIndex, runScope, getInheritedRunFormatting, trackedRunFormattingResolvers, styleResolver, textBoxAnchors, stack, openCommentIds);
        if (nestedSdt) {
          itemNodes.push(nestedSdt);
        }
        commentsAlreadyApplied = true;
        break;
      }
      case "insertion":
      case "deletion":
      case "moveTo":
      case "moveFrom":
        itemNodes.push(...convertTrackedChange(content, content.type === "insertion" || content.type === "moveTo" ? "insertion" : "deletion", nextHyperlinkInstanceIndex, runScope, trackedRunFormattingResolvers, styleResolver, content.type === "moveTo" || content.type === "moveFrom" ? content.type : null, textBoxAnchors, stack, openCommentIds, {
          preserveParentBoundaryOwnership: false,
          preserveSdtBoundaryOccurrences: true
        }));
        commentsAlreadyApplied = true;
        break;
      case "mathEquation": {
        const mathNode = convertMathEquation(content);
        if (mathNode) {
          itemNodes.push(mathNode);
        }
        break;
      }
      case "bookmarkStart":
        itemNodes.push(schema.node("bookmarkBoundary", bookmarkBoundaryAttrsFromMarker(content)));
        break;
      case "bookmarkEnd":
        itemNodes.push(schema.node("bookmarkBoundary", bookmarkBoundaryAttrsFromMarker(content)));
        break;
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        itemNodes.push(schema.node(MOVE_RANGE_BOUNDARY_NODE_NAME, { marker: content }));
        break;
      case "preservedInline":
        itemNodes.push(preservedInlineNode(content));
        break;
      default: {
        const unsupported = content;
        panic(`Unsupported inline SDT content: ${JSON.stringify(unsupported)}`);
      }
    }
    const wrappedNodes = withInlineWrapperMark(itemNodes, stack);
    inlineNodes.push(...commentsAlreadyApplied ? wrappedNodes : applyCommentMarks(wrappedNodes, openCommentIds));
  }
  const sdtNode = schema.node("sdt", sdtAttrsFromProperties(props), inlineNodes.length > 0 ? inlineNodes : undefined);
  return sdtNode.childCount > 0 ? sdtNode : applyCommentMarks([sdtNode], commentsOpenBeforeSdt).at(0) ?? sdtNode;
}
function convertRun(run, resolvedStyleFormatting, runScope, styleResolver, textBoxAnchors) {
  const nodes = [];
  const { marks, mergedFormatting } = buildRunMarks({
    runFormatting: run.formatting,
    inherited: resolvedStyleFormatting,
    styleResolver,
    createMark: runScope.createMark
  });
  if (run.propertyChanges && run.propertyChanges.length > 0) {
    marks.push(runPropertyChangeMark(run.propertyChanges));
  }
  const identity = runIdentityMark(run, runScope.nextRunIdentityId);
  if (identity) {
    marks.push(identity);
  }
  for (const content of run.content) {
    const contentNodes = convertRunContent({
      content,
      marks,
      formatting: mergedFormatting,
      textBoxAnchors,
      authoredFormatting: run.formatting,
      nextHyphenElementId: runScope.nextHyphenElementId,
      nextNoteReferenceOccurrenceId: runScope.nextNoteReferenceOccurrenceId
    });
    for (const node of contentNodes) {
      if (!isRunContentProjectionNode(content.type, node.type.name)) {
        panic(`Run content ${content.type} projected unsupported inline node ${node.type.name}`);
      }
    }
    nodes.push(...contentNodes);
  }
  return nodes;
}
var runHasPageBreakContent = (run) => run.content.some((content) => content.type === "break" && content.breakType === "page");
var runHasMixedContent = (run) => run.content.length > 1 && run.content.some((content) => content.type !== "text");
var inlineHasPageBreakContent = (items) => items.some((content) => {
  switch (content.type) {
    case "run":
      return runHasPageBreakContent(content);
    case "hyperlink":
      return inlineHasPageBreakContent(content.children);
    case "inlineWrapper":
      return inlineHasPageBreakContent(content.content);
    default:
      return false;
  }
});
var fieldResultHasPageBreakContent = (field) => field.type === "simpleField" ? inlineHasPageBreakContent(field.content) : field.fieldResult.some(runHasPageBreakContent);
function reportPageBreakSourceRunContent(run, warn) {
  if (!runHasPageBreakContent(run)) {
    return;
  }
  reportRunContentBesidePageBreak(run, "page-break-bearing-run", warn);
}
function reportTextBoxPageBreakRun(content, sourceDescendants, warn) {
  if (!sourceDescendants.containsPageBreakRun(content)) {
    return;
  }
  warn("A page break inside a text box does not paginate the text box");
}
var scanLeadingPageBreakRun = (run, scan) => {
  for (const content of run.content) {
    if (content.type === "renderedPageBreak") {
      continue;
    }
    if (content.type === "break" && content.breakType === "page") {
      scan.pageBreaks += 1;
      continue;
    }
    if (content.type === "shape" && content.shape.textBody && scan.pageBreaks > 0) {
      scan.textBoxShapeAfterBreak = true;
    }
    if (scan.pageBreaks === 0) {
      scan.contentBeforeBreak = true;
    }
  }
};
var scanLeadingPageBreakContent = (content, scan) => {
  switch (content.type) {
    case "run":
      scanLeadingPageBreakRun(content, scan);
      return;
    case "hyperlink":
      for (const child of content.children)
        scanLeadingPageBreakContent(child, scan);
      return;
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
    case "inlineSdt":
    case "inlineWrapper":
      for (const child of content.content)
        scanLeadingPageBreakContent(child, scan);
      return;
    case "simpleField":
      for (const child of content.content)
        scanLeadingPageBreakContent(child, scan);
      return;
    case "complexField":
      for (const child of content.fieldResult)
        scanLeadingPageBreakRun(child, scan);
      return;
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return;
    case "commentReference":
    case "mathEquation":
    case "preservedInline":
      if (scan.pageBreaks === 0)
        scan.contentBeforeBreak = true;
      return;
    default: {
      const unsupported = content;
      return unsupported;
    }
  }
};
var scanParagraphPageBreaks = (paragraph) => {
  const scan = {
    contentBeforeBreak: false,
    pageBreaks: 0,
    textBoxShapeAfterBreak: false
  };
  for (const content of paragraph.content)
    scanLeadingPageBreakContent(content, scan);
  return scan;
};
var hasSingleLeadingParagraphPageBreak = (paragraph) => {
  const scan = scanParagraphPageBreaks(paragraph);
  return !scan.contentBeforeBreak && scan.pageBreaks === 1;
};
function reportParagraphPageBreakProjection({
  paragraph,
  attrs,
  effectiveFrame,
  sourceDescendants,
  warn
}) {
  const sourceFeatures = sourceDescendants.paragraphFeatures(paragraph);
  if (!sourceFeatures.hasPageBreakRun) {
    return;
  }
  reportParagraphPageBreakRunContent(paragraph, warn);
  const disposition = pageBreakRunParagraphProjectionDispositionForFeatures({
    attrs,
    effectiveFrame,
    textBoxAnchorAfterPageBreak: sourceFeatures.hasTextBoxShape && !sourceFeatures.pageBreakSharesTextBoxShape && scanParagraphPageBreaks(paragraph).textBoxShapeAfterBreak
  });
  if (disposition.status === "exact") {
    return;
  }
  if (disposition.reason !== "textBoxAnchor" && hasSingleLeadingParagraphPageBreak(paragraph)) {
    return;
  }
  warn(disposition.message);
}
function reportParagraphPageBreakRunContent(paragraph, warn) {
  const visitField = (field) => {
    if (field.type === "complexField") {
      if (field.fieldCode.some(runHasPageBreakContent)) {
        warn("A complex-field instruction holds an explicit page break");
      }
      if (!fieldResultHasPageBreakContent(field)) {
        return;
      }
      for (const run of field.fieldResult) {
        reportRunContentBesidePageBreak(run, "field-result", warn);
      }
      return;
    }
    if (!fieldResultHasPageBreakContent(field)) {
      return;
    }
    for (const content of field.content) {
      if (content.type === "run") {
        reportRunContentBesidePageBreak(content, "field-result", warn);
        continue;
      }
      if (content.type !== "hyperlink") {
        continue;
      }
      for (const child of content.children) {
        if (child.type === "run") {
          reportRunContentBesidePageBreak(child, "field-result", warn);
        }
      }
    }
  };
  const visitContent = (content) => {
    switch (content.type) {
      case "run":
        reportPageBreakSourceRunContent(content, warn);
        return;
      case "hyperlink":
        for (const child of content.children) {
          if (child.type === "run") {
            reportPageBreakSourceRunContent(child, warn);
          }
        }
        return;
      case "simpleField":
      case "complexField":
        visitField(content);
        return;
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
      case "inlineSdt":
      case "inlineWrapper":
        for (const child of content.content)
          visitContent(child);
        return;
      default:
        return;
    }
  };
  for (const content of paragraph.content)
    visitContent(content);
}
var PAGE_BREAK_OWNER_DESCRIPTIONS = {
  "field-result": "A field result with an explicit page break",
  "page-break-bearing-run": "A page-break-bearing run"
};
function reportRunContentBesidePageBreak(run, owner, warn) {
  for (const content of run.content) {
    switch (content.type) {
      case "break":
      case "drawing":
      case "endnoteRef":
      case "footnoteRef":
      case "noteMarker":
      case "preservedXml":
      case "renderedPageBreak":
      case "symbol":
      case "tab":
      case "text":
        continue;
      case "shape":
        if (content.shape.textBody) {
          warn(`${PAGE_BREAK_OWNER_DESCRIPTIONS[owner]} also holds a text-box shape`);
        }
        continue;
      case "fieldChar":
      case "instrText":
      case "noBreakHyphen":
      case "softHyphen":
        warn(`${PAGE_BREAK_OWNER_DESCRIPTIONS[owner]} also holds ${content.type}`);
        continue;
      default: {
        const unsupported = content;
        panic(`Unsupported page-break-bearing run content: ${JSON.stringify(unsupported)}`);
      }
    }
  }
}
var RUN_FORMATTING_INFERENCE = {
  bold: "ordinary-toggle",
  boldCs: "structural",
  italic: "ordinary-toggle",
  italicCs: "structural",
  underline: "underline",
  strike: "strike",
  doubleStrike: "double-strike",
  vertAlign: "visible-value",
  smallCaps: "visible-boolean",
  allCaps: "visible-boolean",
  hidden: "visible-boolean",
  noProof: "structural",
  color: "color",
  highlight: "visible-value",
  shading: "preserve",
  fontSize: "font-size",
  fontSizeCs: "structural",
  fontFamily: "font-family",
  language: "nested-visible-value",
  spacing: "visible-value",
  position: "visible-value",
  scale: "scale",
  kerning: "visible-value",
  effect: "visible-value",
  emphasisMark: "visible-value",
  emboss: "visible-boolean",
  imprint: "visible-boolean",
  outline: "visible-boolean",
  shadow: "visible-boolean",
  rtl: "visible-boolean",
  cs: "structural",
  styleId: "structural",
  preserved: "structural"
};
var sameFormattingValue = (left, right) => {
  if (left === right) {
    return true;
  }
  if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) {
    return false;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    return left.every((value, index) => sameFormattingValue(value, right.at(index)));
  }
  const leftEntries = Object.entries(left).filter(([, value]) => value !== undefined);
  const rightEntries = Object.entries(right).filter(([, value]) => value !== undefined);
  if (leftEntries.length !== rightEntries.length) {
    return false;
  }
  return leftEntries.every(([property, value]) => Object.hasOwn(right, property) && sameFormattingValue(value, Reflect.get(right, property)));
};
var isReconstructibleFontFamily = (directValue, effectiveValue) => {
  if (typeof directValue !== "object" || directValue === null || !sameFormattingValue(directValue, effectiveValue)) {
    return false;
  }
  const properties = Object.keys(directValue).filter((property) => Reflect.get(directValue, property) !== undefined);
  return properties.length === 2 && properties.includes("ascii") && properties.includes("hAnsi") && typeof Reflect.get(directValue, "ascii") === "string" && typeof Reflect.get(directValue, "hAnsi") === "string";
};
var canReconstructAuthoredRunFormatting = ({
  directFormatting,
  effectiveFormatting,
  inheritedFormatting
}) => {
  for (const property of Object.keys(directFormatting ?? {})) {
    const directValue = directFormatting?.[property];
    if (directValue === undefined || property === "styleId") {
      continue;
    }
    const inheritedValue = inheritedFormatting?.[property];
    const effectiveValue = effectiveFormatting?.[property];
    switch (RUN_FORMATTING_INFERENCE[property]) {
      case "structural":
        continue;
      case "ordinary-toggle":
        if (directValue !== true || inheritedValue !== true) {
          continue;
        }
        return false;
      case "visible-boolean":
        if (directValue === false || directValue === true && inheritedValue !== true) {
          continue;
        }
        return false;
      case "font-size":
        if (typeof directValue === "number" && Number.isFinite(directValue) && directValue > 0) {
          continue;
        }
        return false;
      case "font-family":
        if (isReconstructibleFontFamily(directValue, effectiveValue)) {
          continue;
        }
        return false;
      case "color":
        if (typeof directValue === "object" && directValue !== null && Reflect.get(directValue, "auto") !== true && Reflect.get(directValue, "themeColor") === undefined && sameFormattingValue(directValue, effectiveValue)) {
          continue;
        }
        return false;
      case "underline":
        if (typeof directValue === "object" && directValue !== null && Reflect.get(directValue, "style") !== "none" && Reflect.get(directValue, "color") === undefined && sameFormattingValue(directValue, effectiveValue) && !sameFormattingValue(directValue, inheritedValue)) {
          continue;
        }
        return false;
      case "strike":
        if (directValue === false) {
          continue;
        }
        if (directValue === true && inheritedFormatting?.strike !== true && inheritedFormatting?.doubleStrike !== true && effectiveFormatting?.doubleStrike !== true) {
          continue;
        }
        return false;
      case "double-strike":
        if (directValue === false) {
          continue;
        }
        if (directValue === true && inheritedFormatting?.strike !== true && inheritedFormatting?.doubleStrike !== true) {
          continue;
        }
        return false;
      case "scale":
        if (normalizeHorizontalScalePercent(typeof directValue === "number" ? directValue : undefined) === directValue && directValue !== inheritedValue) {
          continue;
        }
        return false;
      case "nested-visible-value":
        if (sameFormattingValue(directValue, effectiveValue) && !sameFormattingValue(directValue, inheritedValue)) {
          continue;
        }
        return false;
      case "visible-value":
        if (directValue !== "none" && directValue !== "baseline" && sameFormattingValue(directValue, effectiveValue) && !sameFormattingValue(directValue, inheritedValue)) {
          continue;
        }
        return false;
      case "preserve":
        return false;
    }
  }
  return true;
};
function buildRunMarks({
  runFormatting,
  inherited,
  styleResolver,
  createMark
}) {
  if (runFormatting === undefined && inherited.implicitCharacterStyleApplied === true) {
    return {
      marks: textFormattingToMarks(inherited.formatting, schema, {
        overrideFormatting: undefined,
        directFormatting: undefined,
        authoredCarrier: "reconstruct",
        createMark
      }),
      mergedFormatting: inherited.formatting
    };
  }
  const styleId = runFormatting?.styleId;
  let characterStyleFormatting;
  if (styleId) {
    characterStyleFormatting = styleResolver?.getRunStyleOwnProperties(styleId);
  } else if (!inherited.implicitCharacterStyleApplied) {
    characterStyleFormatting = styleResolver?.getDefaultCharacterStyle()?.rPr;
  }
  let ordinaryRunStyleFormatting = inherited.formatting ? { ...inherited.formatting } : {};
  if (styleId) {
    ordinaryRunStyleFormatting = mergeTextFormatting(inherited.formatting, characterStyleFormatting) ?? {};
  }
  const cascadedStyleFormatting = cascadeStyleTextFormatting([
    { cascade: inherited.toggleCascade, type: "carried" },
    { formatting: characterStyleFormatting, type: "style" }
  ], { ordinaryFormatting: ordinaryRunStyleFormatting });
  const runStyleFormatting = cascadedStyleFormatting.formatting;
  const finalToggleFormatting = cascadeStyleTextFormatting([
    { cascade: cascadedStyleFormatting, type: "carried" },
    { formatting: runFormatting, type: "direct" }
  ], {
    ordinaryFormatting: mergeTextFormatting(runStyleFormatting, runFormatting)
  });
  const mergedFormatting = finalToggleFormatting.formatting;
  const authoredCarrier = canReconstructAuthoredRunFormatting({
    directFormatting: runFormatting,
    effectiveFormatting: mergedFormatting,
    inheritedFormatting: runStyleFormatting
  }) ? "reconstruct" : "preserve";
  const runOverrides = getRunFormattingOverrides({
    directFormatting: runFormatting,
    effectiveStyleFormatting: runStyleFormatting,
    hasCharacterStyle: styleId !== undefined
  });
  const overrideFormatting = authoredCarrier === "reconstruct" && (runOverrides?.bold === true || runOverrides?.italic === true) ? withoutPositiveBoldItalic(runOverrides) : runOverrides;
  const marks = textFormattingToMarks(mergedFormatting, schema, {
    overrideFormatting,
    directFormatting: runFormatting,
    authoredCarrier,
    createMark
  });
  if (styleId) {
    marks.push(createMark("characterStyle", { styleId }));
  }
  return { marks, mergedFormatting };
}
var ORDINARY_STYLE_TOGGLE_KEYS = [
  "strike",
  "allCaps",
  "smallCaps",
  "hidden",
  "emboss",
  "imprint",
  "shadow",
  "outline"
];
var withoutPositiveBoldItalic = (formatting) => {
  const { bold, italic, ...rest } = formatting;
  return {
    ...rest,
    ...bold === true || bold === undefined ? {} : { bold },
    ...italic === true || italic === undefined ? {} : { italic }
  };
};
function getRunFormattingOverrides({
  directFormatting,
  effectiveStyleFormatting,
  hasCharacterStyle
}) {
  const overrides = mergeTextFormatting(undefined, directFormatting);
  if (!overrides || !directFormatting) {
    return overrides;
  }
  for (const key of ORDINARY_STYLE_TOGGLE_KEYS) {
    if (directFormatting[key] === true && (!hasCharacterStyle || effectiveStyleFormatting?.[key] !== true)) {
      Reflect.deleteProperty(overrides, key);
    }
  }
  return overrides;
}
var noteReferenceVertAlign = (vertAlign) => {
  if (isBaselineVertAlign(vertAlign)) {
    return "baseline";
  }
  return vertAlign === "superscript" ? "superscript" : null;
};
var carriedRunFormatting = (formatting) => formatting && Object.keys(formatting).length > 0 ? formatting : undefined;
function convertRunContent({
  content,
  marks,
  formatting,
  textBoxAnchors,
  authoredFormatting,
  nextHyphenElementId,
  nextNoteReferenceOccurrenceId
}) {
  switch (content.type) {
    case "noteMarker":
      return [schema.node("noteMarker", { kind: content.kind }).mark(marks)];
    case "text":
      if (content.text) {
        return [schema.text(content.text, marks)];
      }
      return [];
    case "break":
      if (content.breakType === "textWrapping" || !content.breakType) {
        const attrs = {
          ...content.sourceElement !== undefined ? { sourceElement: content.sourceElement } : {},
          ...content.breakType !== undefined ? { breakType: content.breakType } : {},
          ...content.clear !== undefined ? { clear: content.clear } : {}
        };
        return [schema.node("hardBreak", attrs).mark(marks)];
      }
      if (content.breakType === "column") {
        return [
          schema.node("hardBreak", {
            breakType: "column",
            ...content.clear !== undefined ? { clear: content.clear } : {}
          }).mark(marks)
        ];
      }
      return [
        schema.node("pageBreakRun", content.clear === undefined ? undefined : { clear: content.clear }).mark(marks)
      ];
    case "renderedPageBreak":
      return [schema.node("renderedPageBreak").mark(marks)];
    case "tab":
      return [
        schema.node("tab", content.positional ? { positional: content.positional } : undefined).mark(marks)
      ];
    case "drawing":
      return [
        withRunBoundaryMarks(convertImage({
          image: content.image,
          rawXml: canReplayEditableImageRawXml(content) ? content.rawXml : undefined,
          rawXmlMode: content.rawXmlMode,
          rawImageFingerprint: content.rawXmlMode === DRAWING_RAW_XML_MODES.PRESERVE_ONLY ? undefined : content.rawImageFingerprint,
          liftedTextBoxes: content.liftedTextBoxes,
          runFormatting: carriedRunFormatting(authoredFormatting)
        }), marks)
      ];
    case "shape": {
      const shp = content.shape;
      if (shp.textBody) {
        const anchorId = textBoxAnchors?.get(shp);
        return anchorId ? [
          schema.node("textBoxAnchor", {
            anchorId,
            _docxRunFormatting: { ...authoredFormatting }
          }).mark(marks)
        ] : [];
      }
      return [
        withRunBoundaryMarks(withAlternateContent(convertShape(shp, carriedRunFormatting(authoredFormatting)), replayableShapeAlternateContent(content), content.alternateContent), marks)
      ];
    }
    case "footnoteRef": {
      const footnoteMark = schema.mark("footnoteRef", {
        id: content.id.toString(),
        occurrenceId: nextNoteReferenceOccurrenceId(),
        noteType: "footnote",
        vertAlign: noteReferenceVertAlign(formatting?.vertAlign),
        customMarkFollows: content.customMarkFollows
      });
      return [schema.text(content.id.toString(), [...marks, footnoteMark])];
    }
    case "endnoteRef": {
      const endnoteMark = schema.mark("footnoteRef", {
        id: content.id.toString(),
        occurrenceId: nextNoteReferenceOccurrenceId(),
        noteType: "endnote",
        vertAlign: noteReferenceVertAlign(formatting?.vertAlign),
        customMarkFollows: content.customMarkFollows
      });
      return [schema.text(content.id.toString(), [...marks, endnoteMark])];
    }
    case "fieldChar":
    case "instrText":
      return [];
    case "preservedXml":
      return [
        schema.node("preservedXml", {
          xml: content.xml,
          text: content.text,
          level: PRESERVED_XML_LEVELS.run
        }).mark(marks)
      ];
    case "noBreakHyphen":
    case "softHyphen":
      return [
        schema.text(HYPHEN_TEXT_CARRIERS[content.type], [
          ...marks,
          schema.mark(HYPHEN_ELEMENT_MARK_NAME, { id: nextHyphenElementId() })
        ])
      ];
    case "symbol":
      return [
        schema.node("symbol", { font: content.font, char: content.char }).mark(marks)
      ];
  }
}
var RUN_BOUNDARY_MARK_NAMES = new Set([
  "hyperlink",
  RUN_IDENTITY_MARK_NAME
]);
function withRunBoundaryMarks(node, marks) {
  const ownsWrapperOrSourceRun = marks.some(({ type }) => RUN_BOUNDARY_MARK_NAMES.has(type.name));
  if (!ownsWrapperOrSourceRun) {
    const change = marks.find(({ type }) => type.name === "runPropertyChange");
    return change ? node.mark([change]) : node;
  }
  return node.mark(marks);
}
var authoredEmuAttrs = (values) => Object.values(values).some((value) => value !== undefined) ? values : undefined;
var copiedGradientFill = (fill) => fill?.type === "gradient" && fill.gradient !== undefined ? structuredClone(fill) : undefined;
var copiedDrawingAnchor = (anchor) => anchor === undefined ? undefined : {
  ...anchor,
  ...anchor.simplePosition === undefined ? {} : { simplePosition: { ...anchor.simplePosition } }
};
var copiedWrapDistanceSlots = (slots) => slots === undefined ? undefined : {
  ...slots.drawing === undefined ? {} : { drawing: { ...slots.drawing } },
  ...slots.wrapChild === undefined ? {} : { wrapChild: { ...slots.wrapChild } }
};
var copiedEffectExtentSlots = (slots) => slots === undefined ? undefined : {
  ...slots.drawing === undefined ? {} : { drawing: { ...slots.drawing } },
  ...slots.wrapChild === undefined ? {} : { wrapChild: { ...slots.wrapChild } }
};
var wrapDistanceEmu = (wrap) => ({
  distTop: wrap?.distT,
  distBottom: wrap?.distB,
  distLeft: wrap?.distL,
  distRight: wrap?.distR
});
function convertImage({
  image,
  rawXml,
  rawXmlMode,
  rawImageFingerprint,
  liftedTextBoxes,
  runFormatting
}) {
  const imageData = image;
  const imageSize = imageData.size;
  const widthPx = imageSize?.width ? emuToPixels(imageSize.width) : undefined;
  const heightPx = imageSize?.height ? emuToPixels(imageSize.height) : undefined;
  const wrapType = image.wrap.type;
  const wrapText = image.wrap.wrapText;
  const imagePosition = image.position;
  const hAlign = imagePosition?.horizontal?.alignment;
  let cssFloat;
  if (wrapType === "inline") {
    cssFloat = "none";
  } else if (wrapType === "topAndBottom") {
    cssFloat = "none";
  } else if (wrapType === "square" || wrapType === "tight" || wrapType === "through") {
    if (wrapText === "left") {
      cssFloat = "right";
    } else if (wrapText === "right") {
      cssFloat = "left";
    } else {
      if (hAlign === "left") {
        cssFloat = "left";
      } else if (hAlign === "right") {
        cssFloat = "right";
      } else {
        cssFloat = "none";
      }
    }
  } else {
    cssFloat = "none";
  }
  let displayMode;
  if (wrapType === "inline") {
    displayMode = "inline";
  } else if (wrapType === "topAndBottom") {
    displayMode = "block";
  } else if (wrapType === "behind" || wrapType === "inFront") {
    displayMode = "float";
  } else if (cssFloat !== "none") {
    displayMode = "float";
  } else {
    displayMode = "block";
  }
  const transformAttrs = authoredTransformAttrs(image.transform);
  const distTop = image.wrap.distT != null ? emuToPixels(image.wrap.distT) : undefined;
  const distBottom = image.wrap.distB != null ? emuToPixels(image.wrap.distB) : undefined;
  const distLeft = image.wrap.distL != null ? emuToPixels(image.wrap.distL) : undefined;
  const distRight = image.wrap.distR != null ? emuToPixels(image.wrap.distR) : undefined;
  let position;
  if (imagePosition) {
    position = {};
    if (imagePosition.horizontal) {
      const h = {
        relativeTo: imagePosition.horizontal.relativeTo
      };
      if (imagePosition.horizontal.posOffset !== undefined) {
        h.posOffset = imagePosition.horizontal.posOffset;
      }
      if (imagePosition.horizontal.alignment) {
        h.align = imagePosition.horizontal.alignment;
      }
      position.horizontal = h;
    }
    if (imagePosition.vertical) {
      const v = {
        relativeTo: imagePosition.vertical.relativeTo
      };
      if (imagePosition.vertical.posOffset !== undefined) {
        v.posOffset = imagePosition.vertical.posOffset;
      }
      if (imagePosition.vertical.alignment) {
        v.align = imagePosition.vertical.alignment;
      }
      position.vertical = v;
    }
  }
  let borderWidth;
  let borderColor;
  let borderStyle;
  if (image.outline && image.outline.width) {
    borderWidth = emuToStrokePixels(image.outline.width);
    if (image.outline.color?.rgb) {
      borderColor = `#${image.outline.color.rgb}`;
    }
    borderStyle = cssBorderStyleForDash(image.outline.dash);
  }
  return schema.node("image", {
    src: image.src || "",
    preview: image.preview,
    docPrName: image.docPrName,
    pictureNames: image.pictureNames === undefined ? undefined : { ...image.pictureNames },
    alt: image.alt,
    title: image.title,
    width: widthPx,
    height: heightPx,
    rId: image.rId,
    wrapType,
    displayMode,
    cssFloat,
    ...transformAttrs,
    opacity: image.opacity,
    brightness: image.effects?.brightness,
    contrast: image.effects?.contrast,
    distTop,
    distBottom,
    distLeft,
    distRight,
    cropTop: image.crop?.top,
    cropRight: image.crop?.right,
    cropBottom: image.crop?.bottom,
    cropLeft: image.crop?.left,
    paddingTop: image.padding?.top,
    paddingRight: image.padding?.right,
    paddingBottom: image.padding?.bottom,
    paddingLeft: image.padding?.left,
    position,
    anchor: copiedDrawingAnchor(image.anchor),
    wrapDistanceSlots: copiedWrapDistanceSlots(image.wrap.distanceSlots),
    wrapEffectExtentSlots: copiedEffectExtentSlots(image.wrap.effectExtentSlots),
    wrapPolygon: copiedWrapPolygon(image.wrap.polygon),
    decorative: image.decorative,
    hidden: image.hidden,
    docPrExtensions: image.docPrExtensions ? [...image.docPrExtensions] : undefined,
    frameLocks: image.frameLocks ? { ...image.frameLocks } : undefined,
    borderWidth,
    _docxAuthoredEmu: authoredEmuAttrs({
      width: imageSize?.width,
      height: imageSize?.height,
      borderWidth: image.outline?.width,
      ...wrapDistanceEmu(image.wrap)
    }),
    borderColor,
    borderStyle,
    wrapText,
    hlinkHref: image.hlinkHref,
    hlinkRId: image.hlinkRId,
    hlinkClickSource: image.hlinkClickSource ? { ...image.hlinkClickSource } : undefined,
    hlinkHoverXml: image.hlinkHoverXml,
    docPrId: image.id,
    _docxRawXml: rawXml,
    _docxRawXmlMode: rawXmlMode,
    _docxRawImageFingerprint: rawImageFingerprint,
    _docxLiftedTextBoxes: liftedTextBoxes === undefined ? undefined : copyLiftedTextBoxes(liftedTextBoxes),
    _docxObjectPreview: rawXml !== undefined && /<(?:[A-Za-z_][\w.-]*:)?object(?:\s|>)/u.test(rawXml),
    _docxRunFormatting: runFormatting
  });
}
function convertHyperlink(hyperlink, {
  getInheritedRunFormatting,
  styleResolver,
  hyperlinkIndex,
  textBoxAnchors,
  runScope,
  openCommentIds
}) {
  const nodes = [];
  const href = hyperlink.href || (hyperlink.anchor ? `#${hyperlink.anchor}` : "");
  const linkMark = schema.mark("hyperlink", {
    href,
    anchor: hyperlink.anchor,
    tooltip: hyperlink.tooltip,
    rId: hyperlink.rId,
    target: hyperlink.target,
    history: hyperlink.history,
    docLocation: hyperlink.docLocation,
    _docxHyperlinkIndex: hyperlinkIndex
  });
  for (const { content: child, stack } of withInlineWrapperStacks(hyperlink.children)) {
    const childNodes = [];
    let commentsAlreadyApplied = false;
    switch (child.type) {
      case "commentRangeStart":
        openCommentIds.add(child.id);
        childNodes.push(schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: child }, undefined, [linkMark]));
        commentsAlreadyApplied = true;
        break;
      case "commentRangeEnd":
        openCommentIds.delete(child.id);
        childNodes.push(schema.node(COMMENT_RANGE_BOUNDARY_NODE_NAME, { marker: child }, undefined, [linkMark]));
        commentsAlreadyApplied = true;
        break;
      case "commentReference":
        childNodes.push(schema.node("commentReference", { commentId: child.id }, undefined, [
          linkMark
        ]));
        break;
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        childNodes.push(schema.node(MOVE_RANGE_BOUNDARY_NODE_NAME, { marker: child }, undefined, [linkMark]));
        break;
      case "bookmarkStart":
        childNodes.push(schema.node("bookmarkBoundary", {
          type: "start",
          id: child.id,
          name: child.name,
          colFirst: child.colFirst,
          colLast: child.colLast,
          displacedByCustomXml: child.displacedByCustomXml
        }, undefined, [linkMark]));
        break;
      case "bookmarkEnd":
        childNodes.push(schema.node("bookmarkBoundary", {
          type: "end",
          id: child.id,
          displacedByCustomXml: child.displacedByCustomXml
        }, undefined, [linkMark]));
        break;
      case "preservedInline":
        childNodes.push(preservedInlineNode(child).mark([linkMark]));
        break;
      case "run": {
        const inheritedFormatting = getInheritedRunFormatting(child.formatting);
        const { marks: runMarks, mergedFormatting } = buildRunMarks({
          runFormatting: child.formatting,
          inherited: inheritedFormatting,
          styleResolver,
          createMark: runScope.createMark
        });
        if (child.propertyChanges && child.propertyChanges.length > 0) {
          runMarks.push(runPropertyChangeMark(child.propertyChanges));
        }
        const identity = runIdentityMark(child, runScope.nextRunIdentityId);
        if (identity) {
          runMarks.push(identity);
        }
        const allMarks = [...runMarks, linkMark];
        for (const content of child.content) {
          childNodes.push(...convertRunContent({
            content,
            marks: allMarks,
            formatting: mergedFormatting,
            textBoxAnchors,
            authoredFormatting: child.formatting,
            nextHyphenElementId: runScope.nextHyphenElementId,
            nextNoteReferenceOccurrenceId: runScope.nextNoteReferenceOccurrenceId
          }));
        }
        break;
      }
      case "complexField": {
        const fieldNode = convertField(child, {
          getInheritedRunFormatting,
          styleResolver,
          nextHyperlinkInstanceIndex: () => panic("A complex field result holds no hyperlink."),
          runScope,
          textBoxAnchors,
          openCommentIds
        });
        if (fieldNode)
          childNodes.push(fieldNode.mark(linkMark.addToSet(fieldNode.marks)));
        commentsAlreadyApplied = true;
        break;
      }
      default:
        break;
    }
    const wrappedNodes = withInlineWrapperMark(childNodes, stack, {
      hyperlinkIndex,
      stackStart: 0
    });
    nodes.push(...commentsAlreadyApplied ? wrappedNodes : applyCommentMarks(wrappedNodes, openCommentIds));
  }
  return nodes;
}
function convertShape(shape, runFormatting) {
  const shapeData = shape;
  const shapeSize = shapeData.size;
  const widthPx = shapeSize?.width ? emuToPixels(shapeSize.width) : 100;
  const heightPx = shapeSize?.height ? emuToPixels(shapeSize.height) : 80;
  const shapeAttrs = shape;
  let fillColor;
  let fillColorValue;
  let fillType = "solid";
  let gradientType;
  let gradientAngle;
  let gradientStops;
  if (shape.fill) {
    fillType = shape.fill.type;
    if (shape.fill.color) {
      fillColorValue = shape.fill.color;
      fillColor = resolveColorValueToHex(shape.fill.color);
    }
    if (shape.fill.type === "gradient" && shape.fill.gradient) {
      const g = shape.fill.gradient;
      gradientType = g.type;
      gradientAngle = g.angle;
      gradientStops = JSON.stringify(g.stops.map((s) => ({
        position: s.position,
        color: s.color.rgb ? `#${s.color.rgb}` : "#000000"
      })));
    }
  }
  let outlineWidth;
  let outlineColor;
  let outlineColorValue;
  let outlineStyle = "none";
  let outlineCap;
  let outlineJoin;
  let outlineHeadEnd;
  let outlineTailEnd;
  if (shape.outline) {
    if (shape.outline.width) {
      outlineWidth = emuToStrokePixels(shape.outline.width);
    }
    if (shape.outline.color) {
      outlineColorValue = shape.outline.color;
      outlineColor = resolveColorValueToHex(shape.outline.color);
    }
    outlineStyle = outlineAttrForDash(shape.outline.dash);
    outlineCap = shape.outline.cap;
    outlineJoin = shape.outline.join;
    outlineHeadEnd = shape.outline.headEnd;
    outlineTailEnd = shape.outline.tailEnd;
  } else {
    outlineWidth = 0;
  }
  const transformAttrs = authoredTransformAttrs(shape.transform);
  const wrapType = shape.wrap?.type ?? "inline";
  const displayMode = wrapType === "inline" ? "inline" : "float";
  let cssFloat = "none";
  if (shape.wrap?.wrapText === "left") {
    cssFloat = "right";
  } else if (shape.wrap?.wrapText === "right") {
    cssFloat = "left";
  }
  let position;
  if (shape.position) {
    position = {
      horizontal: {
        relativeTo: shape.position.horizontal.relativeTo,
        ...shape.position.horizontal.posOffset !== undefined ? { posOffset: shape.position.horizontal.posOffset } : {},
        ...shape.position.horizontal.alignment ? { align: shape.position.horizontal.alignment } : {}
      },
      vertical: {
        relativeTo: shape.position.vertical.relativeTo,
        ...shape.position.vertical.posOffset !== undefined ? { posOffset: shape.position.vertical.posOffset } : {},
        ...shape.position.vertical.alignment ? { align: shape.position.vertical.alignment } : {}
      }
    };
  }
  return schema.node("shape", {
    _docxRunFormatting: runFormatting,
    shapeType: shapeAttrs.shapeType ?? "rect",
    geometryAdjustments: shape.geometryAdjustments === undefined ? undefined : JSON.stringify(shape.geometryAdjustments),
    shapeId: shape.id,
    shapeName: shape.name,
    anchor: copiedDrawingAnchor(shape.anchor),
    wrapDistanceSlots: copiedWrapDistanceSlots(shape.wrap?.distanceSlots),
    wrapEffectExtentSlots: copiedEffectExtentSlots(shape.wrap?.effectExtentSlots),
    wrapPolygon: copiedWrapPolygon(shape.wrap?.polygon),
    alt: shape.alt,
    title: shape.title,
    width: widthPx,
    height: heightPx,
    _docxAuthoredEmu: authoredEmuAttrs({
      width: shapeSize?.width,
      height: shapeSize?.height,
      outlineWidth: shape.outline?.width,
      ...wrapDistanceEmu(shape.wrap)
    }),
    fillColor,
    fillColorValue,
    fillType,
    gradientType,
    gradientAngle,
    gradientStops,
    outlineWidth,
    outlineColor,
    outlineColorValue,
    outlineStyle,
    outlineCap,
    outlineJoin,
    outlineHeadEnd,
    outlineTailEnd,
    ...transformAttrs,
    displayMode,
    cssFloat,
    wrapType,
    wrapText: shape.wrap?.wrapText,
    distTop: shape.wrap?.distT !== undefined ? emuToPixels(shape.wrap.distT) : undefined,
    distBottom: shape.wrap?.distB !== undefined ? emuToPixels(shape.wrap.distB) : undefined,
    distLeft: shape.wrap?.distL !== undefined ? emuToPixels(shape.wrap.distL) : undefined,
    distRight: shape.wrap?.distR !== undefined ? emuToPixels(shape.wrap.distR) : undefined,
    position
  });
}
function convertParagraphWithTextBoxes(block, styleResolver, {
  textBoxGroupId,
  context,
  extraRunFormatting,
  preserveEmptyWrapper,
  tableParagraphOverlay
}) {
  const { textBoxes, textBoxAnchors } = extractTextBoxesFromParagraph(block, textBoxGroupId);
  if (textBoxes.length > 0)
    context.placedTextBoxGroup?.();
  const pmParagraph = convertParagraph(block, styleResolver, context, extraRunFormatting, tableParagraphOverlay, textBoxAnchors);
  const nodes = [];
  const isEmptyAfterExtraction = textBoxes.length > 0 && !hasContentBesidesTextBoxAnchors(pmParagraph);
  const keepWrapperParagraph = isEmptyAfterExtraction && (preserveEmptyWrapper === true || hasParagraphBoundaryPayload(block, pmParagraph));
  if (!isEmptyAfterExtraction || keepWrapperParagraph) {
    nodes.push(pmParagraph);
  }
  const standalone = isEmptyAfterExtraction && !keepWrapperParagraph;
  for (const [
    index,
    { textBox, alternateContent, anchorId, trackedChange, inlineSdts }
  ] of textBoxes.entries()) {
    const textBoxNode = convertTextBox(textBox, styleResolver, {
      placement: standalone ? "standalone" : "inlineWithPrevious",
      groupId: textBoxGroupId,
      anchorId,
      context,
      trackedChange,
      inlineSdts,
      ...standalone && index === 0 && block.preservedAttributes ? { hostPreservedAttributes: block.preservedAttributes } : {},
      ...standalone && index === 0 ? { hostParagraph: hostParagraphAttrs(pmParagraph.attrs) } : {}
    });
    nodes.push(withAlternateContent(textBoxNode, alternateContent?.verbatimXml, alternateContent));
  }
  return nodes;
}
function hostParagraphAttrs(attrs) {
  const {
    paraId: _paraId,
    textId: _textId,
    idStability: _idStability,
    _preservedAttributes,
    ...host
  } = proseParagraphAttrsWithoutPropertySource(attrs);
  return host;
}
function hasContentBesidesTextBoxAnchors(paragraph) {
  let hasContent = false;
  paragraph.descendants((node) => {
    if (node.type.name === "textBoxAnchor") {
      return false;
    }
    if (node.type.name === "sdt") {
      if (node.childCount === 0) {
        hasContent = true;
      }
      return !hasContent;
    }
    hasContent = true;
    return false;
  });
  return hasContent;
}
function hasParagraphBoundaryPayload(block, pmParagraph) {
  const bookmarks = pmParagraph.attrs["bookmarks"];
  const emptyHyperlinks = pmParagraph.attrs["_emptyHyperlinks"];
  return Boolean(block.sectionProperties || block.propertyChanges?.length || Array.isArray(bookmarks) && bookmarks.length > 0 || Array.isArray(emptyHyperlinks) && emptyHyperlinks.length > 0);
}
var NO_EXTRACTED_TEXT_BOXES = {
  textBoxes: [],
  textBoxAnchors: new Map
};
function extractTextBoxesFromParagraph(paragraph, textBoxGroupId) {
  if (!mayContainTextBox(paragraph)) {
    return NO_EXTRACTED_TEXT_BOXES;
  }
  return extractTextBoxes(paragraph, textBoxGroupId);
}
function visitTextBoxRuns({
  items,
  context,
  visitRun
}) {
  for (const item of items) {
    if (item.type === "run") {
      if (visitRun(item, context))
        return true;
      continue;
    }
    if (item.type === "complexField") {
      for (const run of item.fieldResult) {
        if (visitRun(run, context))
          return true;
      }
      continue;
    }
    if (item.type === "simpleField") {
      if (visitTextBoxRuns({ items: item.content, context, visitRun }))
        return true;
      continue;
    }
    if (item.type === "insertion" || item.type === "deletion" || item.type === "moveFrom" || item.type === "moveTo") {
      const trackedChange = {
        type: item.type,
        info: item.info
      };
      if (visitTextBoxRuns({
        items: item.content,
        context: { ...context, trackedChange },
        visitRun
      })) {
        return true;
      }
      continue;
    }
    if (item.type === "inlineSdt") {
      const inlineSdts = [
        ...context.inlineSdts,
        sdtAttrsFromProperties(item.properties)
      ];
      if (visitTextBoxRuns({
        items: item.content,
        context: { ...context, inlineSdts },
        visitRun
      })) {
        return true;
      }
      continue;
    }
    if (item.type === "hyperlink") {
      if (visitTextBoxRuns({ items: item.children, context, visitRun }))
        return true;
      continue;
    }
    if (item.type === "inlineWrapper") {
      if (visitTextBoxRuns({ items: item.content, context, visitRun }))
        return true;
    }
  }
  return false;
}
function mayContainTextBox(paragraph) {
  return visitTextBoxRuns({
    items: paragraph.content,
    context: { inlineSdts: [] },
    visitRun: (run) => run.content.some((content) => content.type === "shape" && content.shape.textBody)
  });
}
function extractTextBoxes(paragraph, textBoxGroupId) {
  const textBoxes = [];
  const textBoxAnchors = new Map;
  visitTextBoxRuns({
    items: paragraph.content,
    context: { inlineSdts: [] },
    visitRun: (run, context) => {
      for (const runContent of run.content) {
        if (runContent.type !== "shape" || !runContent.shape.textBody) {
          continue;
        }
        const anchorId = `${textBoxGroupId}:${textBoxes.length}`;
        textBoxAnchors.set(runContent.shape, anchorId);
        textBoxes.push({
          textBox: textBoxFromShape(runContent.shape, runContent.shape.textBody),
          alternateContent: replayableShapeAlternateContent(runContent) === undefined ? undefined : runContent.alternateContent,
          anchorId,
          trackedChange: context.trackedChange,
          inlineSdts: context.inlineSdts
        });
      }
      return false;
    }
  });
  return {
    textBoxes,
    textBoxAnchors
  };
}
function textBoxFromShape(shape, textBody) {
  const textBox = {
    type: "textBox",
    size: shape.size,
    content: textBody.content
  };
  if (shape.id) {
    textBox.id = shape.id;
  }
  if (shape.name !== undefined) {
    textBox.name = shape.name;
  }
  if (shape.alt !== undefined) {
    textBox.alt = shape.alt;
  }
  if (shape.title !== undefined) {
    textBox.title = shape.title;
  }
  if (shape.position) {
    textBox.position = shape.position;
  }
  if (shape.wrap) {
    textBox.wrap = shape.wrap;
  }
  if (shape.anchor) {
    textBox.anchor = shape.anchor;
  }
  if (shape.fill) {
    textBox.fill = shape.fill;
  }
  if (shape.outline) {
    textBox.outline = shape.outline;
  }
  if (shape.transform) {
    textBox.transform = shape.transform;
  }
  if (textBody.margins) {
    textBox.margins = textBody.margins;
  }
  if (textBody.autoFit) {
    textBox.autoFit = textBody.autoFit;
  }
  if (textBody.textWrap) {
    textBox.textWrap = textBody.textWrap;
  }
  if (textBody.anchor) {
    textBox.verticalAlign = textBody.anchor;
  }
  if (textBody.wordArt) {
    textBox.wordArt = textBody.wordArt;
  }
  if (shape.groupChild) {
    textBox.groupChild = shape.groupChild;
  }
  return textBox;
}
function convertTextBox(textBox, styleResolver, options) {
  reportTextBoxPageBreakRun(textBox.content, options.context.pageBreakRunSourceDescendants, options.context.warnPageBreakProjection);
  const textBoxData = textBox;
  const textBoxSize = textBoxData.size;
  const widthPx = textBoxSize?.width ? emuToPixels(textBoxSize.width) : 200;
  const heightPx = textBoxSize?.height ? emuToPixels(textBoxSize.height) : undefined;
  let fillColor;
  if (textBox.fill?.color?.rgb) {
    fillColor = `#${textBox.fill.color.rgb}`;
  }
  const gradientFill = copiedGradientFill(textBox.fill);
  let outlineWidth;
  let outlineColor;
  let outlineStyle;
  if (textBox.outline && textBox.outline.width) {
    outlineWidth = emuToStrokePixels(textBox.outline.width);
    if (textBox.outline.color?.rgb) {
      outlineColor = `#${textBox.outline.color.rgb}`;
    }
    outlineStyle = outlineAttrForDash(textBox.outline.dash) ?? "solid";
  }
  const transformAttrs = authoredTransformAttrs(textBox.transform);
  const marginTop = textBox.margins?.top !== undefined ? emuToPixels(textBox.margins.top) : undefined;
  const marginBottom = textBox.margins?.bottom !== undefined ? emuToPixels(textBox.margins.bottom) : undefined;
  const marginLeft = textBox.margins?.left !== undefined ? emuToPixels(textBox.margins.left) : undefined;
  const marginRight = textBox.margins?.right !== undefined ? emuToPixels(textBox.margins.right) : undefined;
  const textBoxContext = {
    ...options.context,
    openCommentIds: new Set
  };
  const convertBoxBlocks = (blocks) => {
    const nodes = [];
    for (const block of blocks) {
      switch (block.type) {
        case "paragraph":
          nodes.push(...convertParagraphWithTextBoxes(block, styleResolver, {
            textBoxGroupId: textBoxContext.nextTextBoxGroupId(),
            context: textBoxContext
          }));
          break;
        case "table":
          nodes.push(convertTable(block, styleResolver, textBoxContext));
          break;
        case "blockSdt":
          nodes.push(convertBlockSdt(block, convertBoxBlocks));
          break;
        case "blockCustomXml":
          nodes.push(convertBlockCustomXml(block, convertBoxBlocks));
          break;
        case "preservedBlock":
          nodes.push(convertPreservedBlock(block));
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
          nodes.push(convertBlockBookmarkBoundary(block));
          break;
        case "commentRangeStart":
        case "commentRangeEnd":
          nodes.push(convertBlockCommentRangeBoundary(block, textBoxContext.openCommentIds));
          break;
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          nodes.push(convertBlockMoveRangeBoundary(block));
          break;
        default: {
          const unreachable = block;
          return unreachable;
        }
      }
    }
    return nodes;
  };
  const contentNodes = convertBoxBlocks(textBox.content);
  if (contentNodes.length === 0) {
    contentNodes.push(schema.node("paragraph", {}, []));
  }
  const wrapType = textBox.wrap?.type;
  const wrapText = textBox.wrap?.wrapText;
  const hAlign = textBox.position?.horizontal.alignment;
  let position;
  if (textBox.position) {
    position = {
      horizontal: {
        relativeTo: textBox.position.horizontal.relativeTo,
        ...textBox.position.horizontal.posOffset !== undefined ? { posOffset: textBox.position.horizontal.posOffset } : {},
        ...textBox.position.horizontal.alignment ? { align: textBox.position.horizontal.alignment } : {}
      },
      vertical: {
        relativeTo: textBox.position.vertical.relativeTo,
        ...textBox.position.vertical.posOffset !== undefined ? { posOffset: textBox.position.vertical.posOffset } : {},
        ...textBox.position.vertical.alignment ? { align: textBox.position.vertical.alignment } : {}
      }
    };
  }
  let cssFloat;
  if (wrapType === undefined || wrapType === "inline") {
    cssFloat = "none";
  } else if (wrapType === "topAndBottom") {
    cssFloat = "none";
  } else if (wrapType === "square" || wrapType === "tight" || wrapType === "through") {
    if (wrapText === "left") {
      cssFloat = "right";
    } else if (wrapText === "right") {
      cssFloat = "left";
    } else if (hAlign === "left") {
      cssFloat = "left";
    } else if (hAlign === "right") {
      cssFloat = "right";
    } else {
      cssFloat = "none";
    }
  } else {
    cssFloat = "none";
  }
  let displayMode;
  if (wrapType === undefined || wrapType === "inline") {
    displayMode = "inline";
  } else if (wrapType === "topAndBottom") {
    displayMode = "block";
  } else if (wrapType === "behind" || wrapType === "inFront") {
    displayMode = "float";
  } else if (cssFloat !== "none") {
    displayMode = "float";
  } else {
    displayMode = "block";
  }
  const distTop = textBox.wrap?.distT !== undefined ? emuToPixels(textBox.wrap.distT) : undefined;
  const distBottom = textBox.wrap?.distB !== undefined ? emuToPixels(textBox.wrap.distB) : undefined;
  const distLeft = textBox.wrap?.distL !== undefined ? emuToPixels(textBox.wrap.distL) : undefined;
  const distRight = textBox.wrap?.distR !== undefined ? emuToPixels(textBox.wrap.distR) : undefined;
  return schema.node("textBox", {
    width: widthPx,
    height: heightPx,
    _docxAuthoredEmu: authoredEmuAttrs({
      width: textBoxSize?.width,
      height: textBoxSize?.height,
      outlineWidth: textBox.outline?.width,
      marginTop: textBox.margins?.top,
      marginBottom: textBox.margins?.bottom,
      marginLeft: textBox.margins?.left,
      marginRight: textBox.margins?.right,
      ...wrapDistanceEmu(textBox.wrap)
    }),
    anchor: copiedDrawingAnchor(textBox.anchor),
    wrapDistanceSlots: copiedWrapDistanceSlots(textBox.wrap?.distanceSlots),
    wrapEffectExtentSlots: copiedEffectExtentSlots(textBox.wrap?.effectExtentSlots),
    wrapPolygon: copiedWrapPolygon(textBox.wrap?.polygon),
    autoFit: textBox.autoFit,
    wordArt: textBox.wordArt,
    textWrap: textBox.textWrap,
    verticalAlign: textBox.verticalAlign,
    textBoxId: textBox.id,
    textBoxName: textBox.name,
    alt: textBox.alt,
    title: textBox.title,
    fillColor,
    gradientFill,
    outlineWidth,
    outlineColor,
    outlineStyle,
    ...transformAttrs,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    displayMode,
    cssFloat,
    wrapType: wrapType ?? "inline",
    wrapText,
    distTop,
    distBottom,
    distLeft,
    distRight,
    position,
    _docxPlacement: options.placement,
    _docxGroupId: options.groupId,
    _docxAnchorId: options.anchorId,
    _docxGroupChild: textBox.groupChild,
    _docxTextBodyContentState: textBox.content.length === 0 ? { type: "source-empty" } : { type: "authored" },
    _docxTrackedChange: options.trackedChange,
    _docxInlineSdts: options.inlineSdts.length > 0 ? options.inlineSdts : undefined,
    _preservedAttributes: options.hostPreservedAttributes,
    _docxHostParagraph: options.hostParagraph
  }, contentNodes);
}
function headerFooterToProseDoc(content, options) {
  const nodes = [];
  const styleResolver = options?.styles ? createStyleEngine(options.styles) : null;
  const theme = options?.theme ?? null;
  const nextTextBoxGroupId = createTextBoxGroupIdFactory();
  const nextHyperlinkInstanceIndex = createHyperlinkInstanceIndexAllocator();
  const nextNoteReferenceOccurrenceId = createNoteReferenceOccurrenceAllocator();
  const pairedBookmarkIds = collectPairedBookmarkIds(content);
  const conversionContext = {
    listRenderings: new Map,
    theme,
    numbering: options?.numbering === undefined ? undefined : getCachedNumberingMap(options.numbering),
    nextTextBoxGroupId,
    nextHyperlinkInstanceIndex,
    nextNoteReferenceOccurrenceId,
    pairedBookmarkIds,
    pageBreakRunSourceDescendants: buildPageBreakRunSourceDescendantIndex(content),
    storyRangedCommentIds: rangedCommentIds(content),
    openCommentIds: new Set,
    warnPageBreakProjection: pageBreakProjectionWarn(options?.warn),
    tableReviewGeometry: options?.tableReviewGeometry,
    createMark: createMarkInterner(schema)
  };
  const convertBlocks = (blocks) => {
    const out = [];
    for (const block of blocks) {
      switch (block.type) {
        case "paragraph": {
          const isDetachedWatermarkHost = Reflect.get(block, DETACHED_WATERMARK_HOST) === true;
          const paragraphNodes = convertParagraphWithTextBoxes(block, styleResolver, {
            textBoxGroupId: nextTextBoxGroupId(),
            context: conversionContext,
            preserveEmptyWrapper: isDetachedWatermarkHost
          });
          if (isDetachedWatermarkHost) {
            const paragraphNodeIndex = paragraphNodes.findIndex(({ type }) => type.name === "paragraph");
            const paragraphNode = paragraphNodes[paragraphNodeIndex];
            if (paragraphNode) {
              paragraphNodes[paragraphNodeIndex] = recreateProseNodeWithParagraphPropertySource(paragraphNode, {
                attrs: {
                  ...paragraphNode.attrs,
                  _detachedWatermarkHost: true
                }
              });
            }
          }
          out.push(...paragraphNodes);
          break;
        }
        case "table":
          out.push(convertTable(block, styleResolver, conversionContext));
          break;
        case "blockSdt":
          out.push(convertBlockSdt(block, convertBlocks));
          break;
        case "blockCustomXml":
          out.push(convertBlockCustomXml(block, convertBlocks));
          break;
        case "preservedBlock":
          out.push(convertPreservedBlock(block));
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
          out.push(convertBlockBookmarkBoundary(block));
          break;
        case "commentRangeStart":
        case "commentRangeEnd":
          out.push(convertBlockCommentRangeBoundary(block, conversionContext.openCommentIds));
          break;
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          out.push(convertBlockMoveRangeBoundary(block));
          break;
        default: {
          const unsupported = block;
          panic(`Unsupported block content: ${JSON.stringify(unsupported)}`);
        }
      }
    }
    return out;
  };
  nodes.push(...convertBlocks(content));
  if (nodes.length === 0) {
    nodes.push(schema.node("paragraph", {}, []));
  }
  const pmDoc = stampNumberedRefFieldBaselines(schema.node("doc", null, [
    ...continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks(nodes)
  ]));
  assertValidProseMirrorDocument(pmDoc, "Header/footer conversion produced an invalid ProseMirror document");
  return pmDoc;
}
function footnoteToProseDoc(content, options) {
  return headerFooterToProseDoc(content, options);
}
function createEmptyDoc() {
  return schema.node("doc", null, [schema.node("paragraph", {}, [])]);
}
export {
  ProjectionBlockCache,
  collectPairedBookmarkIds,
  createEmptyDoc,
  footnoteToProseDoc,
  headerFooterToProseDoc,
  hostParagraphAttrs,
  standaloneTableCellToProseMirror,
  toProseDoc,
  visitBookmarkBoundaries
};
