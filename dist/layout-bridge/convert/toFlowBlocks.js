// src/layout-bridge/convert/toFlowBlocks.ts
import { resolveDocumentGridLinePitch } from "../../docx/documentGrid.js";
import { isPositionedHeaderFooterTextBoxBlock } from "../../layout-engine/measure/headerFooterPlacement.js";
import { noteTableOrigin } from "../../layout-engine/measure/tableMeasureMemo.js";
import { recordTextBoxAnchorBlockId } from "../../layout-engine/measure/textBoxAnchor.js";
import { shiftFlowBlockPmAnchors } from "../../layout-engine/types.js";
import {
  getPageNumbering,
  withGutter
} from "../../paged-layout/sectionGeometry.js";
import {
  expectBlockSdtAttrs,
  expectHardBreakAttrs,
  expectParagraphAttrs,
  expectTextBoxAttrs
} from "../../prosemirror/attrs/index.js";
import {
  cloneListCounterState
} from "../../prosemirror/listMarker.js";
import {
  formatCounter,
  resolveListTemplate
} from "../../prosemirror/listMarker.js";
import { resolveNumberedRefFields } from "../../prosemirror/numberedRefFields.js";
import { paragraphHoldsOnlySectionMark } from "../../prosemirror/sectionCarrier.js";
import { expectTextBoxAnchorAttrs } from "../../prosemirror/textBoxAnchorAttrs.js";
import { textBoxHostParagraph } from "../../prosemirror/textBoxHostParagraph.js";
import { assertValidProseMirrorDocument } from "../../prosemirror/validation.js";
import { createStyleEngine } from "../../style-engine/index.js";
import { getColumns } from "../sectionColumns.js";
import { convertAltChunkPlaceholder } from "./altChunkPlaceholder.js";
import {
  mergeRunInParagraphs,
  reserveLeadingEmptyOutlineHeight,
  suppressEmptyInlineTextBoxHosts,
  suppressFinalEmptyParagraphAfterTable,
  suppressFinalParagraphInRepeatedEmptySuffix
} from "./flowBlockPostprocessing.js";
import { convertBorderSpecToLayout } from "./flowBorders.js";
import {
  freshBlockIdsFrom,
  nextBlockId,
  preferBlockIds,
  resetBlockIdCounter,
  takeHandedOutBlockIds,
  twipsToPixels
} from "./flowConversionShared.js";
import { resetBlockIdCounter as resetBlockIdCounter2 } from "./flowConversionShared.js";
import { convertImage } from "./imageConversion.js";
import { collectNoteRefs as collectNoteRefs2 } from "./noteReferences.js";
import { collectNoteRefs } from "./noteReferences.js";
import {
  splitParagraphAtBreaks
} from "./pageBreakSplitting.js";
import {
  sectionMarkSpaceAfter
} from "./paragraphAttrs.js";
import {
  convertParagraph,
  convertParagraphWithListMarker,
  drawsParagraphBorder,
  paragraphListMarker
} from "./paragraphConversion.js";
import { groupParagraphFrames } from "./paragraphFrames.js";
import {
  applySectionDocumentGrid,
  applySectionStartsToBoundaries,
  coalesceTrailingPageBreakBeforeContinuousSection,
  getLastMapKey,
  readFinalSectionStart
} from "./sectionBoundaries.js";
import { convertTable, convertTextBoxNode } from "./tableConversion.js";
import {
  convertsWithOtherNodes,
  freezeKeptBlock,
  freezesKeptBlocks,
  restoreListCounterState,
  sameCheckpoint,
  takeCheckpoint
} from "./topLevelConversion.js";
function toFlowBlocks(doc, options = {}) {
  assertValidProseMirrorDocument(doc, "Cannot layout invalid ProseMirror document");
  const listCounters = options.listCounters ?? new Map;
  const originalListCounters = options.originalListCounters ?? new Map;
  const lastAdvancedNumId = getLastMapKey(listCounters);
  const lastAdvancedOriginalNumId = getLastMapKey(originalListCounters);
  const listCounterState = {
    counters: listCounters,
    abstractCounters: options.listAbstractCounters ?? new Map,
    seenLevels: options.listSeenNumIds ?? new Set,
    ...lastAdvancedNumId !== undefined ? { lastAdvancedNumId } : {}
  };
  const originalListCounterState = {
    counters: originalListCounters,
    abstractCounters: options.originalListAbstractCounters ?? new Map,
    seenLevels: options.originalListSeenNumIds ?? new Set,
    ...lastAdvancedOriginalNumId !== undefined ? { lastAdvancedNumId: lastAdvancedOriginalNumId } : {}
  };
  const opts = {
    ...options,
    listCounters: listCounterState.counters,
    listAbstractCounters: listCounterState.abstractCounters,
    listSeenNumIds: listCounterState.seenLevels,
    originalListCounters: originalListCounterState.counters,
    originalListAbstractCounters: originalListCounterState.abstractCounters,
    originalListSeenNumIds: originalListCounterState.seenLevels,
    listCounterStreams: {
      final: listCounterState,
      original: originalListCounterState
    },
    textBoxAnchorBlockIds: new Map,
    numberingTabIgnoresIndent: doc.attrs["_doNotUseIndentAsNumberingTabStop"] === true,
    styleResolver: createStyleEngine(options.styles),
    numberedRefResults: resolveNumberedRefFields(doc, {
      listCounterState: cloneListCounterState(listCounterState),
      originalListCounterState: cloneListCounterState(originalListCounterState)
    })
  };
  const paragraphBlocks = options.paragraphBlocks;
  paragraphBlocks?.use(opts);
  const seeded = options.listCounters !== undefined || options.listAbstractCounters !== undefined || options.listSeenNumIds !== undefined || options.originalListCounters !== undefined || options.originalListAbstractCounters !== undefined || options.originalListSeenNumIds !== undefined;
  const recording = paragraphBlocks !== undefined && !seeded;
  const lastConversion = recording ? paragraphBlocks?.lastConversion(doc) : undefined;
  resetBlockIdCounter(lastConversion?.freshFrom ?? 0);
  const hasFontResolutionContext = options.embeddedFontFamilyMap !== undefined || options.documentFontFacts !== undefined;
  const blocks = [];
  const offset = 0;
  let lastSectionMarginsTwips = {
    top: 1440,
    bottom: 1440,
    left: 1440,
    right: 1440
  };
  let sdtSeq = 0;
  const sdtStack = [];
  const tagBlockWithSdtStack = (block) => {
    if (sdtStack.length === 0) {
      return;
    }
    if (block.kind === "paragraph" || block.kind === "table") {
      block.sdtGroups = [...sdtStack];
    }
  };
  const trackedPush = (block) => {
    tagBlockWithSdtStack(block);
    if (hasFontResolutionContext)
      attachFontResolutionContext(block, options);
    blocks.push(block);
  };
  let projectedMarker;
  const pushParagraphProjection = (node, pos) => {
    const listMarker = paragraphListMarker(node, opts);
    projectedMarker = { marker: listMarker };
    const kept = paragraphBlocks?.take(node, pos, listMarker, nextBlockId);
    if (kept) {
      trackedPush(kept);
      return;
    }
    const breaks = [];
    const paragraph = convertParagraphWithListMarker(node, pos, opts, listMarker, breaks);
    if (breaks.length === 0) {
      paragraphBlocks?.keep(node, pos, listMarker, paragraph);
    }
    const projected = splitParagraphAtBreaks({
      breaks,
      paragraph,
      splitPageBreakAndParagraphMark: options.splitPageBreakAndParagraphMark === true
    });
    if (breaks.length > 0) {
      placeTextBoxAnchorsBeforePageBreaks(node, pos, projected);
    }
    for (const block of projected) {
      trackedPush(block);
    }
  };
  let sectionStartBlockCount = 0;
  const sectionMarks = new Map;
  const textBoxPageBreakByAnchorId = new Map;
  const textBoxesBeforePageBreak = new Map;
  const placeTextBoxAnchorsBeforePageBreaks = (node, pos, projected) => {
    let breakIndex = 0;
    node.descendants((child, childOffset) => {
      if (child.type.name !== "textBoxAnchor") {
        return true;
      }
      const anchorPos = pos + 1 + childOffset;
      while (breakIndex < projected.length) {
        const block = projected[breakIndex];
        if (block?.kind === "pageBreak" && (block.pmStart ?? 0) > anchorPos) {
          break;
        }
        breakIndex += 1;
      }
      const { anchorId } = expectTextBoxAnchorAttrs(child);
      const pageBreak = projected[breakIndex];
      if (pageBreak?.kind === "pageBreak") {
        textBoxPageBreakByAnchorId.set(anchorId, pageBreak);
      }
      const anchorFragment = projected.slice(0, breakIndex).findLast((block) => (block.pmStart ?? 0) <= anchorPos);
      if (anchorFragment?.kind === "paragraph") {
        opts.textBoxAnchorBlockIds.set(anchorId, anchorFragment.id);
      } else {
        opts.textBoxAnchorBlockIds.delete(anchorId);
      }
      return false;
    });
  };
  const hostByGroup = options.storyKind === "headerFooter" ? new Map : undefined;
  const pushTextBox = (node, pos) => {
    const textBox = convertTextBoxNode(node, pos, opts);
    const {
      _docxAnchorId: anchorId,
      _docxGroupId: group,
      _docxPlacement: placement
    } = expectTextBoxAttrs(node);
    if (hostByGroup && placement === "standalone" && isPositionedHeaderFooterTextBoxBlock(textBox)) {
      const host = textBoxHostParagraph(node);
      if (host) {
        const line = convertParagraph(host, pos, opts);
        delete line.pmStart;
        delete line.pmEnd;
        trackedPush(line);
        if (group !== undefined)
          hostByGroup.set(group, line.id);
        recordTextBoxAnchorBlockId(textBox, line.id);
      } else if (group !== undefined) {
        const id = hostByGroup.get(group);
        if (id !== undefined)
          recordTextBoxAnchorBlockId(textBox, id);
      }
    }
    const pageBreak = anchorId === undefined ? undefined : textBoxPageBreakByAnchorId.get(anchorId);
    if (!pageBreak) {
      trackedPush(textBox);
      return;
    }
    tagBlockWithSdtStack(textBox);
    if (hasFontResolutionContext)
      attachFontResolutionContext(textBox, options);
    const heldBack = textBoxesBeforePageBreak.get(pageBreak);
    if (heldBack) {
      heldBack.push(textBox);
    } else {
      textBoxesBeforePageBreak.set(pageBreak, [textBox]);
    }
  };
  const releaseTextBoxesBeforePageBreaks = () => {
    if (textBoxesBeforePageBreak.size === 0) {
      return;
    }
    const inFlowOrder = blocks.splice(0);
    for (const block of inFlowOrder) {
      const heldBack = block.kind === "pageBreak" ? textBoxesBeforePageBreak.get(block) : undefined;
      for (const textBox of heldBack ?? []) {
        blocks.push(textBox);
      }
      blocks.push(block);
    }
  };
  const trailingPageBreakSectionPositions = new Set;
  const consumedPageBreakPositions = new Set;
  const collectTrailingPageBreakSections = (parent, contentStart) => {
    let childStart = contentStart;
    for (let index = 0;index < parent.childCount; index += 1) {
      const child = parent.child(index);
      const next = index + 1 < parent.childCount ? parent.child(index + 1) : undefined;
      const paragraphAttrs = child.type.name === "paragraph" ? expectParagraphAttrs(child) : undefined;
      if (paragraphAttrs && next?.type.name === "pageBreak" && paragraphAttrs._trailingPageBreak === true && paragraphAttrs._sectionProperties !== undefined) {
        trailingPageBreakSectionPositions.add(childStart);
        consumedPageBreakPositions.add(childStart + child.nodeSize);
      }
      if (child.type.name === "blockSdt" || child.type.name === "blockCustomXml") {
        collectTrailingPageBreakSections(child, childStart + 1);
      }
      childStart += child.nodeSize;
    }
  };
  collectTrailingPageBreakSections(doc, offset);
  const visit = (node, pos) => {
    switch (node.type.name) {
      case "blockCustomXml": {
        let childOffset = pos + 1;
        for (let i = 0;i < node.childCount; i += 1) {
          const child = node.child(i);
          visit(child, childOffset);
          childOffset += child.nodeSize;
        }
        return;
      }
      case "blockSdt": {
        const attrs = expectBlockSdtAttrs(node);
        sdtSeq += 1;
        const group = {
          id: `sdt-${sdtSeq}`,
          pmPos: pos,
          sdtType: attrs.sdtType
        };
        if (attrs.alias) {
          group.alias = attrs.alias;
        }
        if (attrs.tag) {
          group.tag = attrs.tag;
        }
        if (typeof attrs.id === "number") {
          group.sdtId = attrs.id;
        }
        if (attrs.lock) {
          group.lock = attrs.lock;
        }
        if (attrs.showingPlaceholder) {
          group.showingPlaceholder = true;
        }
        if (typeof attrs.checked === "boolean") {
          group.checked = attrs.checked;
        }
        if (attrs.dateFormat) {
          group.dateFormat = attrs.dateFormat;
        }
        if (attrs.listItems) {
          group.listItemsJson = attrs.listItems;
        }
        sdtStack.push(group);
        const startIndex = blocks.length;
        let childOffset = pos + 1;
        for (let i = 0;i < node.childCount; i += 1) {
          const child = node.child(i);
          visit(child, childOffset);
          childOffset += child.nodeSize;
        }
        sdtStack.pop();
        const groupBlocks = [];
        for (let i = startIndex;i < blocks.length; i += 1) {
          const b = blocks[i];
          if (b && (b.kind === "paragraph" || b.kind === "table")) {
            groupBlocks.push(b);
          }
        }
        const ourPmPos = group.pmPos;
        for (let i = 0;i < groupBlocks.length; i += 1) {
          const b = groupBlocks[i];
          if (!b || !b.sdtGroups) {
            continue;
          }
          const idx = b.sdtGroups.findIndex((g) => g.pmPos === ourPmPos);
          if (idx === -1) {
            continue;
          }
          let position;
          if (groupBlocks.length === 1) {
            position = "only";
          } else if (i === 0) {
            position = "first";
          } else if (i === groupBlocks.length - 1) {
            position = "last";
          } else {
            position = "middle";
          }
          const next = [...b.sdtGroups];
          const existing = next[idx];
          if (!existing) {
            continue;
          }
          next[idx] = { ...existing, position };
          b.sdtGroups = next;
        }
        return;
      }
      default:
        break;
    }
    switch (node.type.name) {
      case "paragraph": {
        const pmAttrs = expectParagraphAttrs(node);
        const secProps = pmAttrs._sectionProperties;
        const hasSectionBreak = secProps !== undefined;
        const firstChild = node.firstChild;
        const isStandaloneColumnBreak = node.childCount === 1 && firstChild?.type.name === "hardBreak" && expectHardBreakAttrs(firstChild).breakType === "column";
        const isEmptySectionMark = paragraphHoldsOnlySectionMark(node);
        const opensSection = blocks.length === sectionStartBlockCount;
        let markerDropped = false;
        if (isStandaloneColumnBreak) {
          const columnBreak = {
            kind: "columnBreak",
            id: nextBlockId(),
            pmStart: pos,
            pmEnd: pos + node.nodeSize
          };
          trackedPush(columnBreak);
        } else if (!isEmptySectionMark) {
          pushParagraphProjection(node, pos);
        } else if (drawsParagraphBorder(pmAttrs.borders) || opensSection) {
          pushParagraphProjection(node, pos);
          const mark = blocks.at(-1);
          if (!opensSection && mark?.kind === "paragraph" && mark.attrs?.pageBreakBefore) {
            delete mark.attrs.pageBreakBefore;
          }
        } else {
          markerDropped = true;
        }
        if (hasSectionBreak) {
          if (trailingPageBreakSectionPositions.has(pos)) {
            const sourceParagraph = blocks.at(-1);
            if (sourceParagraph?.kind === "paragraph" && sourceParagraph.pmStart === pos) {
              const pageBreak = {
                kind: "pageBreak",
                id: nextBlockId(),
                pmStart: pos + node.nodeSize,
                pmEnd: pos + node.nodeSize + 1
              };
              trackedPush(pageBreak);
              const sourceAttrs = sourceParagraph.attrs;
              const carrierSpacing = sourceAttrs?.spacing ? { ...sourceAttrs.spacing } : undefined;
              if (carrierSpacing) {
                delete carrierSpacing.before;
              }
              const carrierAttrs = {
                ...carrierSpacing ? { spacing: carrierSpacing } : {},
                ...sourceAttrs?.automaticSpacing?.after === true ? { automaticSpacing: { after: true } } : {},
                ...sourceAttrs?.spacingExplicit?.after === true ? { spacingExplicit: { after: true } } : {},
                ...sourceAttrs?.hasDirectParagraphFormatting === true ? { hasDirectParagraphFormatting: true } : {},
                ...sourceAttrs?.hasDirectParagraphMarkFormatting === true ? { hasDirectParagraphMarkFormatting: true } : {},
                ...sourceAttrs?.snapToGrid !== undefined ? { snapToGrid: sourceAttrs.snapToGrid } : {},
                ...sourceAttrs?.documentGridLinePitch !== undefined ? { documentGridLinePitch: sourceAttrs.documentGridLinePitch } : {},
                ...sourceAttrs?.defaultFontSize !== undefined ? { defaultFontSize: sourceAttrs.defaultFontSize } : {},
                ...sourceAttrs?.defaultFontFamily !== undefined ? { defaultFontFamily: sourceAttrs.defaultFontFamily } : {},
                ...sourceAttrs?.defaultAlternateFontFamily !== undefined ? {
                  defaultAlternateFontFamily: sourceAttrs.defaultAlternateFontFamily
                } : {}
              };
              const carrier = {
                kind: "paragraph",
                id: nextBlockId(),
                runs: [],
                attrs: carrierAttrs,
                pmStart: pos + node.nodeSize,
                pmEnd: pos + node.nodeSize
              };
              trackedPush(carrier);
            }
          }
          const sectionBreak = {
            kind: "sectionBreak",
            id: nextBlockId()
          };
          const breakType = secProps?.sectionStart;
          if (breakType) {
            sectionBreak.type = breakType;
          }
          if (secProps) {
            sectionBreak.pageNumbering = getPageNumbering(secProps);
            const documentGridLinePitchTwips = resolveDocumentGridLinePitch(secProps.docGrid);
            if (documentGridLinePitchTwips !== undefined) {
              sectionBreak.documentGridLinePitchTwips = documentGridLinePitchTwips;
            }
            if (secProps.pageWidth || secProps.pageHeight) {
              sectionBreak.pageSize = {
                w: twipsToPixels(secProps.pageWidth ?? 12240),
                h: twipsToPixels(secProps.pageHeight ?? 15840)
              };
            }
            if (secProps.marginTop !== undefined || secProps.marginBottom !== undefined || secProps.marginLeft !== undefined || secProps.marginRight !== undefined || secProps.gutter !== undefined) {
              lastSectionMarginsTwips = {
                top: secProps.marginTop ?? lastSectionMarginsTwips.top,
                bottom: secProps.marginBottom ?? lastSectionMarginsTwips.bottom,
                left: secProps.marginLeft ?? lastSectionMarginsTwips.left,
                right: secProps.marginRight ?? lastSectionMarginsTwips.right
              };
              sectionBreak.margins = withGutter({
                top: twipsToPixels(lastSectionMarginsTwips.top),
                bottom: twipsToPixels(lastSectionMarginsTwips.bottom),
                left: twipsToPixels(lastSectionMarginsTwips.left),
                right: twipsToPixels(lastSectionMarginsTwips.right)
              }, secProps, options.gutterAtTop === true ? { gutterAtTop: true } : undefined);
              if (secProps.headerDistance !== undefined) {
                sectionBreak.margins.header = twipsToPixels(secProps.headerDistance);
              }
              if (secProps.footerDistance !== undefined) {
                sectionBreak.margins.footer = twipsToPixels(secProps.footerDistance);
              }
            }
            const columns = getColumns(secProps);
            if (columns) {
              sectionBreak.columns = columns;
            }
          }
          trackedPush(sectionBreak);
          sectionStartBlockCount = blocks.length;
          sectionMarks.set(sectionBreak.id, {
            projection: markerDropped ? "omitted" : "visible",
            after: sectionMarkSpaceAfter(pmAttrs, options.doNotUseHTMLParagraphAutoSpacing === true)
          });
        }
        break;
      }
      case "table":
        trackedPush(convertTable({
          node,
          startPos: pos,
          options: opts,
          opensStory: blocks.length === 0
        }));
        break;
      case "image": {
        const image = convertImage(node, pos, opts.pageContentHeight);
        if (image !== undefined) {
          trackedPush(image);
        }
        break;
      }
      case "textBox":
        pushTextBox(node, pos);
        break;
      case "preservedBlock":
        for (const block of convertAltChunkPlaceholder(node, pos, opts)) {
          trackedPush(block);
        }
        break;
      case "horizontalRule":
      case "pageBreak": {
        if (consumedPageBreakPositions.has(pos)) {
          break;
        }
        const pb = {
          kind: "pageBreak",
          id: nextBlockId(),
          pmStart: pos,
          pmEnd: pos + node.nodeSize
        };
        trackedPush(pb);
        break;
      }
      default:
        break;
    }
  };
  let pending;
  const checkpoint = (previous) => {
    const live = takeLiveCheckpointView();
    return previous !== undefined && sameCheckpoint(live, previous) ? previous : takeCheckpoint(listCounterState, originalListCounterState, lastSectionMarginsTwips, blocks.length - sectionStartBlockCount);
  };
  const takeLiveCheckpointView = () => ({
    final: listCounterState,
    original: originalListCounterState,
    margins: lastSectionMarginsTwips,
    sectionBlocks: blocks.length - sectionStartBlockCount
  });
  const startsFrom = (state) => sameCheckpoint(pending ?? takeLiveCheckpointView(), state);
  const bringLiveStateUpToDate = () => {
    const state = pending;
    if (state === undefined)
      return;
    restoreListCounterState(listCounterState, state.final);
    restoreListCounterState(originalListCounterState, state.original);
    lastSectionMarginsTwips = state.margins;
    sectionStartBlockCount = blocks.length - state.sectionBlocks;
    pending = undefined;
    return state;
  };
  const kept = lastConversion?.nodes ?? [];
  const nodeCount = doc.childCount;
  let keptStart = 0;
  while (keptStart < nodeCount && keptStart < kept.length && kept[keptStart]?.node === doc.child(keptStart))
    keptStart += 1;
  let keptEnd = 0;
  while (keptEnd < nodeCount - keptStart && keptEnd < kept.length - keptStart && kept[kept.length - 1 - keptEnd]?.node === doc.child(nodeCount - 1 - keptEnd))
    keptEnd += 1;
  const keptIndex = (index) => {
    if (index < keptStart)
      return index;
    if (index >= nodeCount - keptEnd)
      return index - nodeCount + kept.length;
    return;
  };
  const stateAfter = (index) => kept[index + 1]?.before ?? lastConversion?.end;
  const changedEnd = kept.length - keptEnd;
  const survivors = new Map;
  if (changedEnd > keptStart && nodeCount - keptEnd > keptStart) {
    const earlier = new Map;
    for (let at = keptStart;at < changedEnd; at += 1) {
      const node = kept[at]?.node;
      if (node === undefined)
        continue;
      const places = earlier.get(node);
      if (places === undefined)
        earlier.set(node, [at]);
      else
        places.push(at);
    }
    for (let index = keptStart;index < nodeCount - keptEnd; index += 1) {
      const at = earlier.get(doc.child(index))?.shift();
      if (at !== undefined)
        survivors.set(index, at);
    }
  }
  const survivorPlaces = new Set(survivors.values());
  const predecessor = (index) => {
    const at = keptIndex(index) ?? survivors.get(index);
    if (at !== undefined)
      return kept[at];
    return index < changedEnd && !survivorPlaces.has(index) ? kept[index] : undefined;
  };
  const converted = [];
  let lastBefore;
  let pos = offset;
  for (let index = 0;index < nodeCount; index += 1) {
    const node = doc.child(index);
    const keptAt = keptIndex(index);
    const previous = keptAt === undefined ? undefined : kept[keptAt];
    if (keptAt !== undefined && previous !== undefined && !convertsWithOtherNodes(node) && startsFrom(previous.before) && previous.openedStoryWithTable === true === (blocks.length === 0 && previous.blocks.at(0)?.kind === "table")) {
      if (previous.pos === pos && previous.firstSdt === sdtSeq) {
        for (const block of previous.blocks)
          blocks.push(block);
        sdtSeq += previous.sdts;
        converted.push(previous);
        lastBefore = previous.before;
        pending = stateAfter(keptAt);
        pos += node.nodeSize;
        continue;
      }
      const moved = previous.paragraphMarker !== undefined && previous.ids.length === 1 && previous.sdts === 0 ? paragraphBlocks?.take(node, pos, previous.paragraphMarker.marker, () => previous.ids[0] ?? nextBlockId()) : undefined;
      if (moved !== undefined) {
        trackedPush(moved);
        converted.push({
          ...previous,
          pos,
          firstSdt: sdtSeq,
          blocks: [moved]
        });
        lastBefore = previous.before;
        pending = stateAfter(keptAt);
        pos += node.nodeSize;
        continue;
      }
      if (node.type.name === "table" && previous.sdts === 0) {
        const delta = pos - previous.pos;
        const shifted = previous.blocks.map((block) => {
          const copy = shiftFlowBlockPmAnchors(block, delta);
          if (block.kind === "table" && copy.kind === "table")
            noteTableOrigin(copy, block);
          return copy;
        });
        for (const block of shifted)
          blocks.push(block);
        converted.push({
          ...previous,
          pos,
          firstSdt: sdtSeq,
          blocks: shifted
        });
        lastBefore = previous.before;
        pending = stateAfter(keptAt);
        pos += node.nodeSize;
        continue;
      }
    }
    const resumed = bringLiveStateUpToDate();
    if (!recording) {
      visit(node, pos);
      pos += node.nodeSize;
      continue;
    }
    const before = resumed ?? checkpoint(lastBefore);
    const firstSdt = sdtSeq;
    const firstBlock = blocks.length;
    projectedMarker = undefined;
    preferBlockIds(predecessor(index)?.ids ?? []);
    visit(node, pos);
    const ids = takeHandedOutBlockIds();
    const projected = blocks.slice(firstBlock);
    converted.push({
      node,
      pos,
      ids,
      firstSdt,
      sdts: sdtSeq - firstSdt,
      before,
      blocks: projected,
      ...firstBlock === 0 && projected.at(0)?.kind === "table" ? { openedStoryWithTable: true } : {},
      ...projectedMarker !== undefined && node.type.name === "paragraph" && projected.length === 1 && projected[0]?.kind === "paragraph" ? { paragraphMarker: projectedMarker } : {}
    });
    lastBefore = before;
    pos += node.nodeSize;
  }
  if (recording) {
    paragraphBlocks?.recordConversion({
      doc,
      nodes: converted,
      end: pending ?? checkpoint(lastBefore),
      freshFrom: freshBlockIdsFrom()
    });
  }
  releaseTextBoxesBeforePageBreaks();
  suppressEmptyInlineTextBoxHosts(blocks);
  reserveLeadingEmptyOutlineHeight(blocks);
  const trailingEndnoteIds = options.trailingEndnoteIds;
  const endsInEndnoteArea = trailingEndnoteIds !== undefined && trailingEndnoteIds.size > 0 && collectNoteRefs(blocks, "endnoteRefId").some(({ noteId }) => trailingEndnoteIds.has(noteId));
  if (!endsInEndnoteArea) {
    if (options.storyKind !== "headerFooter") {
      suppressFinalEmptyParagraphAfterTable(blocks);
    }
    suppressFinalParagraphInRepeatedEmptySuffix(blocks);
  }
  const mergedBlocks = mergeRunInParagraphs(blocks);
  const tableCellLinePitch = doc.attrs["_adjustLineHeightInTable"] === true ? "sectionGrid" : undefined;
  const griddedBlocks = applySectionDocumentGrid(mergedBlocks, {
    finalLinePitchTwips: opts.finalSectionDocumentGridLinePitchTwips,
    tableCellLinePitch
  });
  const boundaryBlocks = applySectionStartsToBoundaries(griddedBlocks, readFinalSectionStart(doc), sectionMarks);
  const reconciledBlocks = coalesceTrailingPageBreakBeforeContinuousSection(boundaryBlocks, options.splitPageBreakAndParagraphMark === true, sectionMarks);
  const result = groupParagraphFrames(reconciledBlocks);
  if (recording && freezesKeptBlocks()) {
    for (const node of converted)
      for (const block of node.blocks)
        freezeKeptBlock(block);
    for (const block of result)
      freezeKeptBlock(block);
  }
  return result;
}
var attachFontResolutionContext = (block, options) => {
  switch (block.kind) {
    case "paragraph":
      for (const run of block.runs) {
        if (run.kind !== "image" && run.kind !== "lineBreak") {
          if (options.embeddedFontFamilyMap !== undefined) {
            run.embeddedFontFamilyMap = options.embeddedFontFamilyMap;
          }
          if (options.documentFontFacts !== undefined) {
            run.documentFontFacts = options.documentFontFacts;
          }
        }
      }
      block.attrs ??= {};
      if (options.embeddedFontFamilyMap !== undefined) {
        block.attrs.embeddedFontFamilyMap = options.embeddedFontFamilyMap;
      }
      if (options.documentFontFacts !== undefined) {
        block.attrs.documentFontFacts = options.documentFontFacts;
      }
      if (block.attrs.listMarkerFormatting) {
        block.attrs.listMarkerFormatting = {
          ...block.attrs.listMarkerFormatting,
          ...options.embeddedFontFamilyMap === undefined ? {} : { embeddedFontFamilyMap: options.embeddedFontFamilyMap },
          ...options.documentFontFacts === undefined ? {} : { documentFontFacts: options.documentFontFacts }
        };
      }
      break;
    case "table":
      for (const row of block.rows) {
        for (const cell of row.cells) {
          for (const cellBlock of cell.blocks)
            attachFontResolutionContext(cellBlock, options);
        }
      }
      break;
    case "textBox":
      for (const contentBlock of block.content)
        attachFontResolutionContext(contentBlock, options);
      break;
    case "image":
    case "sectionBreak":
    case "pageBreak":
    case "columnBreak":
      break;
    default: {
      const exhaustive = block;
      return exhaustive;
    }
  }
};
export {
  collectNoteRefs2 as collectNoteRefs,
  convertBorderSpecToLayout,
  formatCounter,
  resetBlockIdCounter2 as resetBlockIdCounter,
  resolveListTemplate,
  toFlowBlocks
};
