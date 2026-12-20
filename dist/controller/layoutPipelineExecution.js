// src/controller/layoutPipelineExecution.ts
import { survivingComments } from "@stll/docx-core/ops";
import { displayCommentsFrom } from "../display-list/build/commentAnnotations.js";
import {
  displayListFurnitureFrom
} from "../display-list/editor/pageRenderer.js";
import { resolveDocumentGridLinePitch } from "../docx/documentGrid.js";
import { buildBookmarkPageMap } from "../fields/bookmarkPages.js";
import { buildBookmarkText } from "../fields/bookmarkText.js";
import { environmentFieldClock } from "../fields/fieldClock.js";
import {
  buildNotePlaces,
  buildStoryFieldValues,
  fieldValuesEqual,
  noteFieldsSettled,
  resolveFieldValues,
  resolveNoteFieldValues,
  unplacedNoteFieldInputs
} from "../fields/resolveFieldValues.js";
import {
  collectRunningStyleReferences
} from "../fields/runningStyleReferences.js";
import { buildSectionPageCounts } from "../fields/sectionPageCounts.js";
import { buildSeqValues } from "../fields/seqValues.js";
import {
  buildDocumentFontFacts,
  documentFontFactsCacheIdentity
} from "../fonts/documentFontFacts.js";
import { buildFontAlternates } from "../fonts/fontAlternates.js";
import {
  prepareEndnoteAreas,
  resolveEndnoteNumbering,
  resolveEndnotePosition,
  spliceEndnoteAreas,
  trailingEndnoteIds
} from "../layout-bridge/convert/endnoteLayout.js";
import {
  buildFootnoteContentMap,
  collectFootnoteRefs,
  computeNoteDisplayNumbers,
  FOOTNOTE_ENTRY_MARGIN_BOTTOM,
  measureFootnoteSeparatorBand,
  remapNoteMarkerText
} from "../layout-bridge/convert/footnoteLayout.js";
import { bodyMarginsClearHeaderFooter } from "../layout-bridge/convert/headerFooterBodyClearance.js";
import { remapMarkupViewBlocks } from "../layout-bridge/convert/markupViewFlow.js";
import { applyTemplatePreviewToBlocks } from "../layout-bridge/convert/templatePreviewFlow.js";
import { toFlowBlocks } from "../layout-bridge/convert/toFlowBlocks.js";
import { WORD_UNSPECIFIED_FONT_SIZE } from "../layout-bridge/convert/wordFontSize.js";
import {
  footnoteHeadHeights,
  settleFootnoteContinuation
} from "../layout-engine/footnoteContinuation.js";
import { layoutDocument } from "../layout-engine/index.js";
import {
  recordLayoutComplete,
  recordLayoutError,
  recordLayoutPhase,
  recordLayoutStart,
  recordMarkupViewIncomplete,
  recordUnplacedField
} from "../layout-engine/layoutInstrumentation.js";
import {
  labelMeasureCachesFontSet,
  syncMeasureCachesToFontSet
} from "../layout-engine/measure/cache.js";
import { collectRequestedHyphenationDictionaries } from "../layout-engine/measure/hyphenationDictionaries.js";
import {
  measureBlocks,
  measureSingleBlockWithoutFloatingZones
} from "../layout-engine/measure/measureBlocks.js";
import {
  installCanvasMeasureProvider,
  resetCanvasContext
} from "../layout-engine/measure/measureContainer.js";
import { NO_FIELD_VALUES } from "../layout-engine/measure/measureParagraph.js";
import {
  settleBodyFloatingWrap
} from "../layout-engine/measure/raisedTableWrap.js";
import { forgetTableMeasures } from "../layout-engine/measure/tableMeasureMemo.js";
import {
  resolveBodyTableLeadingSpacing,
  resolveEffectiveParagraphSpacingTree
} from "../layout-engine/paragraphSpacing.js";
import { renderPages } from "../layout-painter/renderPage.js";
import {
  attachAuthoredMarginsToLayoutPages,
  resolveBodyPageGeometry
} from "../paged-layout/bodyPageGeometry.js";
import { resolveDocumentLayoutSettings } from "../paged-layout/documentLayoutSettings.js";
import { tryBuildIncrementalMeasures } from "../paged-layout/incrementalMeasure.js";
import {
  getPageNumbering,
  twipsToPixels
} from "../paged-layout/sectionGeometry.js";
import { markupViewNotes } from "../prosemirror/markupViewNotes.js";
import { projectMarkupView } from "../prosemirror/markupViewProjection.js";
import { templatePreviewValuesKey } from "../prosemirror/plugins/templatePreviewValues.js";
import {
  readModel
} from "../types/documentModel.js";
import { getDocumentWatermark } from "../watermark/index.js";
import { diffAgainstCommittedLayout } from "./committedLayoutDiff.js";
import { clearCommittedLine } from "./committedLinePaint.js";
import { LAYOUT_MEASURE } from "./layoutRunOptions.js";
var sameMeasureInputs = (left, right) => left.embeddedFontFamilyMap === right.embeddedFontFamilyMap && left.documentFontFactsCacheIdentity === right.documentFontFactsCacheIdentity && left.styles === right.styles && left.theme === right.theme && left.bodyFlowSettingsKey === right.bodyFlowSettingsKey && left.pageContentHeight === right.pageContentHeight && left.fontSet === right.fontSet && left.fontAlternates.size === right.fontAlternates.size && [...left.fontAlternates].every(([name, alternate]) => right.fontAlternates.get(name) === alternate) && left.markupView === right.markupView && left.showCommentHighlights === right.showCommentHighlights && left.altChunkMarkerText === right.altChunkMarkerText;
var incrementalDirtyRange = ({
  session,
  state,
  preview,
  measureInputs
}) => {
  const { lastPmDoc, lastMeasureInputs } = session;
  if (!lastPmDoc || !lastMeasureInputs || !sameMeasureInputs(lastMeasureInputs, measureInputs)) {
    return null;
  }
  const diff = diffAgainstCommittedLayout({ doc: lastPmDoc, preview: session.lastTemplatePreview }, { doc: state.doc, preview });
  switch (diff.type) {
    case "full":
      return null;
    case "range":
      return diff.range;
    default: {
      const unreachable = diff;
      return unreachable;
    }
  }
};
var resolveWatermarkImageSrc = (document, watermark) => {
  if (watermark?.kind !== "picture" || watermark.imageTargetExternal === true) {
    return;
  }
  const target = watermark.imageTarget;
  return target === undefined ? undefined : document.package.media?.get(target)?.dataUrl;
};
function runLayoutPipelineWithPainter(deps, state, options = {}) {
  clearCommittedLine(deps.pagesContainer);
  const { result, missing } = collectRequestedHyphenationDictionaries(() => runLayoutPipelineMeasured(deps, state, options));
  deps.hyphenationReadiness.track(missing);
  return result;
}
function runLayoutPipelineMeasured(deps, state, options) {
  const {
    contentWidth,
    columns,
    pageSize,
    margins,
    pageGap,
    showMarginGuides,
    marginGuideColor,
    syncCoordinator,
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    headerContentRId,
    footerContentRId,
    firstPageHeaderContentRId,
    firstPageFooterContentRId,
    sectionHeaderFooterRefs,
    theme: _theme,
    sectionProperties,
    document: model,
    defaultTabStop,
    mirrorMargins,
    styles,
    layout,
    hfPMs,
    painter,
    pagesContainer,
    session,
    renderHfFromContentOrPm,
    renderHeaderFooterContentByRId,
    readFontSetSignature,
    buildFootnoteRenderItems,
    describeInvalidHighlightMarks,
    displayListPagePainter,
    emptyTemplatePreviewEntries: EMPTY_TEMPLATE_PREVIEW_ENTRIES,
    emptyTemplatePreviewHidden: EMPTY_TEMPLATE_PREVIEW_HIDDEN,
    markupView,
    showCommentHighlights = true,
    altChunkMarkerText
  } = deps;
  const document = model && readModel(model);
  let outcome = {};
  let pendingArtifacts;
  let pendingTemplatePreview;
  let pendingNoteFields = null;
  installCanvasMeasureProvider();
  const fontSet = readFontSetSignature();
  if (syncMeasureCachesToFontSet(fontSet)) {
    resetCanvasContext();
  }
  const reason = options.reason ?? "manual";
  const recordPhaseDuration = (phase, startedAt) => {
    recordLayoutPhase(reason, phase, performance.now() - startedAt);
  };
  const currentEpoch = syncCoordinator.getStateSeq();
  recordLayoutStart(reason);
  syncCoordinator.onLayoutStart();
  try {
    const fieldClock = environmentFieldClock();
    let phaseStartedAt = performance.now();
    const pageContentHeight = pageSize.h - margins.top - margins.bottom;
    const fontAlternates = buildFontAlternates(document?.package.fontTable);
    const documentFontFacts = buildDocumentFontFacts(document?.package.fontTable);
    const displayCommentHighlights = showCommentHighlights && markupView !== "no-markup" && markupView !== "original";
    const embeddedFontFamilies = session.embeddedFontFamilyMap ? { embeddedFontFamilyMap: session.embeddedFontFamilyMap } : {};
    const documentSettings = document?.package.settings;
    const resolvedDocumentSettings = resolveDocumentLayoutSettings(documentSettings, { defaultTabStopTwips: defaultTabStop });
    const measureInputs = {
      ...embeddedFontFamilies,
      documentFontFactsCacheIdentity: documentFontFactsCacheIdentity(documentFontFacts),
      styles,
      theme: _theme,
      bodyFlowSettingsKey: JSON.stringify(resolvedDocumentSettings.bodyFlowOptions),
      pageContentHeight,
      fontSet,
      fontAlternates,
      markupView,
      showCommentHighlights: displayCommentHighlights,
      ...altChunkMarkerText === undefined ? {} : { altChunkMarkerText }
    };
    if (session.lastMeasureInputs && !sameMeasureInputs(session.lastMeasureInputs, measureInputs))
      forgetTableMeasures();
    const flowOpts = {
      ...resolvedDocumentSettings.bodyFlowOptions,
      showCommentHighlights: displayCommentHighlights,
      ...altChunkMarkerText === undefined ? {} : { altChunkMarkerText },
      ...embeddedFontFamilies,
      ...documentFontFacts === undefined ? {} : { documentFontFacts },
      pageContentHeight,
      fontAlternates,
      ...styles ? { styles } : {},
      ...document === null ? {} : { defaultSize: WORD_UNSPECIFIED_FONT_SIZE },
      paragraphBlocks: session.paragraphBlocks
    };
    if (_theme !== undefined) {
      flowOpts.theme = _theme;
    }
    const finalSectionDocumentGridLinePitchTwips = resolveDocumentGridLinePitch(document?.package.document.sections?.at(-1)?.properties.docGrid);
    if (finalSectionDocumentGridLinePitchTwips !== undefined) {
      flowOpts.finalSectionDocumentGridLinePitchTwips = finalSectionDocumentGridLinePitchTwips;
    }
    const endnotePosition = resolveEndnotePosition(document?.package.settings?.endnotePr?.position, document?.package.document.sections?.at(-1)?.properties);
    const bodyTrailingEndnoteIds = trailingEndnoteIds(document?.package.endnotes, endnotePosition);
    if (bodyTrailingEndnoteIds.size > 0) {
      flowOpts.trailingEndnoteIds = bodyTrailingEndnoteIds;
    }
    const projection = projectMarkupView(state, markupView);
    if (projection.type === "resolved" && projection.completeness === "partial") {
      recordMarkupViewIncomplete(markupView);
    }
    const viewDoc = projection.type === "resolved" ? projection.doc : state.doc;
    const flowDoc = document === null ? viewDoc.type.create({
      ...viewDoc.attrs,
      _finalSectionStart: sectionProperties?.sectionStart ?? null
    }, viewDoc.content, viewDoc.marks) : viewDoc;
    let newBlocks = toFlowBlocks(flowDoc, flowOpts);
    if (projection.type === "resolved") {
      newBlocks = remapMarkupViewBlocks(newBlocks, projection);
    }
    const previewState = templatePreviewValuesKey.getState(state);
    const previewEntries = previewState?.entries ?? EMPTY_TEMPLATE_PREVIEW_ENTRIES;
    const previewHidden = previewState?.hidden ?? EMPTY_TEMPLATE_PREVIEW_HIDDEN;
    const previewMode = previewState?.preview?.mode ?? "plain";
    if (previewEntries.length > 0 || previewHidden.length > 0) {
      newBlocks = applyTemplatePreviewToBlocks(newBlocks, {
        entries: previewEntries,
        hidden: previewHidden,
        mode: previewMode
      });
    }
    pendingTemplatePreview = {
      entries: previewEntries,
      hidden: previewHidden,
      mode: previewMode
    };
    outcome.blocks = newBlocks;
    recordPhaseDuration("flow-blocks", phaseStartedAt);
    phaseStartedAt = performance.now();
    const footnoteRefs = collectFootnoteRefs(newBlocks);
    const documentFootnotes = markupViewNotes(document?.package.footnotes, markupView, state, document);
    const hasFootnotes = footnoteRefs.length > 0 && documentFootnotes !== undefined;
    const footnoteDisplayNumbers = documentFootnotes ? computeNoteDisplayNumbers(documentFootnotes, footnoteRefs.map((ref) => ref.footnoteId)) : undefined;
    const documentEndnotes = markupViewNotes(document?.package.endnotes, markupView, state, document);
    const sectionPropertiesForMargins = document?.package.document.sections?.map((section) => section.properties) ?? (sectionProperties ? [sectionProperties] : []);
    const endnoteNumbering = resolveEndnoteNumbering({
      blocks: newBlocks,
      endnotes: documentEndnotes,
      sections: sectionPropertiesForMargins,
      defaults: documentSettings?.endnotePr
    });
    newBlocks = remapNoteMarkerText(newBlocks, {
      ...footnoteDisplayNumbers ? { footnoteNumbers: footnoteDisplayNumbers } : {},
      endnoteTexts: endnoteNumbering.displayTexts
    });
    newBlocks = resolveBodyTableLeadingSpacing(newBlocks);
    outcome.blocks = newBlocks;
    const hfMetricsHeader = {
      section: "header",
      pageSize,
      margins
    };
    const hfMetricsFooter = {
      section: "footer",
      pageSize,
      margins
    };
    const hfPageCountEstimate = layout?.pages.length ?? 1;
    const buildHfOptions = (pageCount, fieldInputs) => {
      const hfMeasureBlocks = (hfBlocks, hfWidth, fieldValues) => measureBlocks(hfBlocks, hfWidth, fieldValues, undefined, undefined, {
        allowEndTabOverflow: true
      });
      return {
        ...resolvedDocumentSettings.storyFlowOptions,
        markupView,
        showCommentHighlights: displayCommentHighlights,
        ...altChunkMarkerText === undefined ? {} : { altChunkMarkerText },
        ...flowOpts.styles ? { styles: flowOpts.styles } : {},
        ...document?.package.numbering === undefined ? {} : { numbering: document.package.numbering },
        ...flowOpts.defaultSize === undefined ? {} : { defaultSize: flowOpts.defaultSize },
        ..._theme !== undefined ? { theme: _theme } : {},
        fontAlternates,
        ...embeddedFontFamilies,
        ...flowOpts.documentFontFacts === undefined ? {} : { documentFontFacts: flowOpts.documentFontFacts },
        resolveFields: (hfBlocks) => buildStoryFieldValues({
          blocks: hfBlocks,
          pageCount,
          clock: fieldClock,
          ...fieldInputs === undefined ? {} : { inputs: fieldInputs }
        }),
        measureBlocks: hfMeasureBlocks
      };
    };
    const hfOptions = buildHfOptions(hfPageCountEstimate);
    let headerContentForRender = renderHfFromContentOrPm(headerContent, headerContentRId, hfPMs, contentWidth, hfMetricsHeader, hfOptions);
    let footerContentForRender = renderHfFromContentOrPm(footerContent, footerContentRId, hfPMs, contentWidth, hfMetricsFooter, hfOptions);
    const hasTitlePg = sectionProperties?.titlePg === true;
    let firstPageHeaderForRender = hasTitlePg ? renderHfFromContentOrPm(firstPageHeaderContent, firstPageHeaderContentRId, hfPMs, contentWidth, hfMetricsHeader, hfOptions) : undefined;
    let firstPageFooterForRender = hasTitlePg ? renderHfFromContentOrPm(firstPageFooterContent, firstPageFooterContentRId, hfPMs, contentWidth, hfMetricsFooter, hfOptions) : undefined;
    let headerContentByRId = renderHeaderFooterContentByRId(document?.package.headers, hfPMs, contentWidth, hfMetricsHeader, hfOptions);
    let footerContentByRId = renderHeaderFooterContentByRId(document?.package.footers, hfPMs, contentWidth, hfMetricsFooter, hfOptions);
    const pageGeometry = resolveBodyPageGeometry({
      blocks: newBlocks,
      pageSize,
      margins,
      columns,
      pageNumbering: getPageNumbering(sectionProperties),
      sections: sectionPropertiesForMargins,
      finalSection: document?.package.document.sections?.at(-1)?.properties,
      settings: documentSettings,
      sectionHeaderFooterRefs,
      header: headerContentForRender,
      footer: footerContentForRender,
      headerContentByRId,
      footerContentByRId
    });
    newBlocks = pageGeometry.blocks;
    outcome.blocks = newBlocks;
    const { blockWidths } = pageGeometry;
    recordPhaseDuration("header-footer", phaseStartedAt);
    phaseStartedAt = performance.now();
    const measureBody = (inputs) => pageGeometry.measure(newBlocks, inputs.fieldValues, inputs);
    const previousArtifacts = session.artifacts;
    const dirtyRange = options.measure === LAYOUT_MEASURE.incremental ? incrementalDirtyRange({
      session,
      state,
      preview: pendingTemplatePreview,
      measureInputs
    }) : null;
    const incrementalResult = dirtyRange && previousArtifacts ? tryBuildIncrementalMeasures({
      previousBlocks: previousArtifacts.blocks,
      previousMeasures: previousArtifacts.measures,
      previousBlockWidths: previousArtifacts.blockWidths,
      nextBlocks: newBlocks,
      nextBlockWidths: blockWidths,
      dirtyRange,
      measureBlock: (block, blockWidth, blockIndex) => measureSingleBlockWithoutFloatingZones({
        block,
        blockWidth,
        blockIndex,
        fieldValues: NO_FIELD_VALUES
      })
    }) : null;
    let forwardMeasures = incrementalResult?.measures ?? measureBody({ fieldValues: NO_FIELD_VALUES });
    let newMeasures = forwardMeasures;
    newBlocks = resolveEffectiveParagraphSpacingTree(newBlocks);
    outcome.blocks = newBlocks;
    pendingArtifacts = {
      blocks: newBlocks,
      blockWidths,
      measures: newMeasures
    };
    outcome.measures = newMeasures;
    recordPhaseDuration("measure-blocks", phaseStartedAt);
    let noteFields = session.lastNoteFields ?? unplacedNoteFieldInputs(hfPageCountEstimate, fieldClock);
    let noteStories = [];
    const buildNoteOptions = () => {
      const noteOptions = {
        ...resolvedDocumentSettings.storyFlowOptions,
        measureBlocks: (blocks, width, fieldValues) => measureBlocks(blocks, width, fieldValues),
        resolveFields: (blocks, note) => {
          const values = resolveNoteFieldValues(blocks, note, noteFields);
          noteStories.push({ blocks, note, values });
          return values;
        },
        showCommentHighlights: displayCommentHighlights,
        ...altChunkMarkerText === undefined ? {} : { altChunkMarkerText },
        markupView
      };
      if (flowOpts.styles) {
        noteOptions.styles = flowOpts.styles;
      }
      if (flowOpts.defaultSize !== undefined) {
        noteOptions.defaultSize = flowOpts.defaultSize;
      }
      if (_theme !== undefined) {
        noteOptions.theme = _theme;
      }
      if (document?.package.numbering !== undefined) {
        noteOptions.numbering = document.package.numbering;
      }
      noteOptions.fontAlternates = fontAlternates;
      if (session.embeddedFontFamilyMap) {
        noteOptions.embeddedFontFamilyMap = session.embeddedFontFamilyMap;
      }
      if (flowOpts.documentFontFacts !== undefined) {
        noteOptions.documentFontFacts = flowOpts.documentFontFacts;
      }
      return noteOptions;
    };
    const prepareEndnotes = () => documentEndnotes ? prepareEndnoteAreas({
      blocks: newBlocks,
      endnotes: documentEndnotes,
      ...endnoteNumbering,
      position: endnotePosition,
      sections: sectionPropertiesForMargins,
      gutterSettings: documentSettings,
      separatorStories: {
        separator: document?.package.endnoteSeparator,
        continuationSeparator: document?.package.endnoteContinuationSeparator
      },
      options: buildNoteOptions()
    }) : undefined;
    let endnoteAreas = prepareEndnotes();
    const paginateBody = (measures, nextLayoutOpts) => {
      if (endnoteAreas === undefined) {
        return layoutDocument(newBlocks, measures, nextLayoutOpts);
      }
      const flow = spliceEndnoteAreas(newBlocks, measures, endnoteAreas);
      return layoutDocument(flow.blocks, flow.measures, {
        ...nextLayoutOpts,
        noteAreas: endnoteAreas.noteAreas
      });
    };
    let stabilizedFieldValues = NO_FIELD_VALUES;
    let unplacedFields = [];
    const layoutWithNoteAreas = (nextLayoutOpts) => {
      const settled = settleBodyFloatingWrap({
        blocks: newBlocks,
        measures: forwardMeasures,
        layout: (measures) => paginateBody(measures, nextLayoutOpts),
        measure: (inputs) => measureBody({ fieldValues: stabilizedFieldValues, ...inputs })
      });
      if (newMeasures !== settled.measures) {
        newMeasures = settled.measures;
        pendingArtifacts = {
          blocks: newBlocks,
          blockWidths,
          measures: newMeasures
        };
        outcome.measures = newMeasures;
      }
      return settled.layout;
    };
    const withFootnoteHeights = (nextLayoutOpts) => {
      if (!hasFootnotes) {
        return nextLayoutOpts;
      }
      const footnoteHeightById = new Map;
      for (const [id, content] of footnoteContentMap) {
        footnoteHeightById.set(id, content.height + FOOTNOTE_ENTRY_MARGIN_BOTTOM);
      }
      return {
        ...nextLayoutOpts,
        ...footnoteSeparator === undefined ? {} : { footnoteSeparator },
        footnoteHeightById,
        footnoteHeadHeightById: footnoteHeadHeights(footnoteContentMap, footnoteHeightById),
        footnoteContinuation: nextLayoutOpts.footnoteContinuation ?? {
          trailingPages: 0
        }
      };
    };
    phaseStartedAt = performance.now();
    let newLayout;
    let pageFootnoteMap = new Map;
    let footnoteContentMap = new Map;
    let footnoteSeparator;
    let footnoteContinuationSeparator;
    const buildLayoutOpts = () => {
      const nextLayoutOpts = {
        ...pageGeometry.layoutOptions,
        ...resolvedDocumentSettings.layoutOptions,
        pageGap,
        mirrorMargins
      };
      if (document?.package.document.sections !== undefined) {
        nextLayoutOpts.sectionVerticalAlignments = document.package.document.sections.map(({ properties }) => properties.verticalAlign);
      } else if (sectionProperties !== null && sectionProperties !== undefined) {
        nextLayoutOpts.sectionVerticalAlignments = [
          sectionProperties.verticalAlign
        ];
      }
      if (nextLayoutOpts.sectionFirstPageMargins === undefined && hasTitlePg) {
        nextLayoutOpts.firstPageMargins = bodyMarginsClearHeaderFooter({
          authoredMargins: margins,
          pageHeight: pageSize.h,
          preparedHeader: firstPageHeaderForRender,
          preparedFooter: firstPageFooterForRender
        });
      }
      return nextLayoutOpts;
    };
    const layoutOpts = buildLayoutOpts();
    let layoutOptsUsed = layoutOpts;
    const prepareFootnotes = (footnotes) => {
      footnoteContentMap = buildFootnoteContentMap(footnotes, footnoteRefs, contentWidth, buildNoteOptions());
      footnoteSeparator = measureFootnoteSeparatorBand(document?.package.footnoteSeparator, contentWidth, buildNoteOptions());
      footnoteContinuationSeparator = measureFootnoteSeparatorBand(document?.package.footnoteContinuationSeparator, contentWidth, buildNoteOptions());
    };
    if (hasFootnotes) {
      prepareFootnotes(documentFootnotes);
      layoutOptsUsed = withFootnoteHeights(layoutOpts);
      newLayout = layoutWithNoteAreas(layoutOptsUsed);
      pageFootnoteMap = new Map;
      for (const page of newLayout.pages) {
        if (page.footnoteIds && page.footnoteIds.length > 0) {
          pageFootnoteMap.set(page.number, page.footnoteIds);
        }
      }
    } else {
      newLayout = layoutWithNoteAreas(layoutOpts);
    }
    const rebuildFootnotePageMap = () => {
      pageFootnoteMap = new Map;
      for (const page of newLayout.pages) {
        if (page.footnoteIds && page.footnoteIds.length > 0) {
          pageFootnoteMap.set(page.number, page.footnoteIds);
        }
      }
    };
    const relayoutWithCurrentMeasures = (nextLayoutOpts) => {
      layoutOptsUsed = withFootnoteHeights(nextLayoutOpts);
      newLayout = layoutWithNoteAreas(layoutOptsUsed);
      if (hasFootnotes) {
        rebuildFootnotePageMap();
      }
    };
    const stabilizeFieldWidths = () => {
      if (incrementalResult) {
        return;
      }
      const MAX_FIELD_STABILIZATION_PASSES = 3;
      let previousFieldValues = null;
      for (let pass = 0;pass < MAX_FIELD_STABILIZATION_PASSES; pass++) {
        const seqValues = buildSeqValues(newBlocks);
        const bookmarkTextInputs = previousFieldValues === null ? { seqValues } : { fieldValues: previousFieldValues, seqValues };
        const resolved = resolveFieldValues({
          blocks: newBlocks,
          measures: newMeasures,
          pages: newLayout.pages,
          shared: {
            totalPages: newLayout.pages.length,
            bookmarkPages: buildBookmarkPageMap(newLayout.pages, newBlocks),
            bookmarkText: buildBookmarkText(newBlocks, bookmarkTextInputs),
            seqValues,
            sectionPageCounts: buildSectionPageCounts(newLayout.pages),
            clock: fieldClock
          }
        });
        const { values, changed } = resolved;
        unplacedFields = resolved.unplaced;
        const settled = previousFieldValues === null ? !changed : fieldValuesEqual(previousFieldValues, values);
        if (settled) {
          stabilizedFieldValues = values;
          break;
        }
        previousFieldValues = values;
        stabilizedFieldValues = values;
        forwardMeasures = measureBody({ fieldValues: values });
        relayoutWithCurrentMeasures(layoutOptsUsed);
        pendingArtifacts = {
          blocks: newBlocks,
          blockWidths,
          measures: newMeasures
        };
        outcome.measures = newMeasures;
      }
    };
    stabilizeFieldWidths();
    const settleFootnotes = () => {
      if (!hasFootnotes) {
        return;
      }
      const settled = settleFootnoteContinuation({
        layout: newLayout,
        contentById: footnoteContentMap,
        continuationSeparator: footnoteContinuationSeparator,
        used: {
          carriedHeights: layoutOptsUsed.footnoteCarriedHeights,
          trailingPages: layoutOptsUsed.footnoteContinuation?.trailingPages ?? 0
        },
        relayout: (carriedHeights, trailingPages) => {
          const next = {
            ...layoutOptsUsed,
            footnoteContinuation: { trailingPages }
          };
          if (carriedHeights === undefined) {
            delete next.footnoteCarriedHeights;
          } else {
            next.footnoteCarriedHeights = carriedHeights;
          }
          relayoutWithCurrentMeasures(next);
          stabilizeFieldWidths();
          return newLayout;
        }
      });
      if (settled.changed) {
        newLayout = settled.layout;
        rebuildFootnotePageMap();
      }
    };
    settleFootnotes();
    const laidOutNoteFields = () => {
      const seqValues = buildSeqValues(newBlocks);
      return {
        places: buildNotePlaces(newLayout.pages, (blockId) => endnoteAreas?.noteStoryByBlockId.get(String(blockId))),
        shared: {
          totalPages: newLayout.pages.length,
          bookmarkPages: buildBookmarkPageMap(newLayout.pages, newBlocks),
          bookmarkText: buildBookmarkText(newBlocks, {
            fieldValues: stabilizedFieldValues,
            seqValues
          }),
          seqValues,
          sectionPageCounts: buildSectionPageCounts(newLayout.pages),
          clock: fieldClock
        }
      };
    };
    const MAX_NOTE_FIELD_PASSES = 2;
    for (let pass = 0;pass < MAX_NOTE_FIELD_PASSES && noteStories.some(({ values }) => values.size > 0); pass++) {
      const laidOut = laidOutNoteFields();
      const settled = noteFieldsSettled(noteStories, laidOut);
      noteFields = laidOut;
      if (settled) {
        break;
      }
      noteStories = [];
      endnoteAreas = prepareEndnotes();
      if (hasFootnotes) {
        prepareFootnotes(documentFootnotes);
      }
      relayoutWithCurrentMeasures(layoutOpts);
      stabilizeFieldWidths();
      settleFootnotes();
    }
    pendingNoteFields = noteFields;
    for (const field of unplacedFields) {
      recordUnplacedField(field);
    }
    newLayout = attachAuthoredMarginsToLayoutPages(newLayout, {
      authoredMargins: margins,
      mirrorMargins,
      sectionPropertiesForMargins,
      gutterSettings: documentSettings
    });
    let runningStyleReferences;
    const getRunningStyleReferences = () => runningStyleReferences ??= collectRunningStyleReferences({
      pages: newLayout.pages,
      blocks: newBlocks,
      styles: flowOpts.styles
    });
    const rebuildHeaderFooterForLayout = () => {
      const seqValues = buildSeqValues(newBlocks);
      const bookmarkTextInputs = {
        fieldValues: stabilizedFieldValues,
        seqValues
      };
      const finalHfFieldInputs = {
        bookmarkPages: buildBookmarkPageMap(newLayout.pages, newBlocks),
        bookmarkText: buildBookmarkText(newBlocks, bookmarkTextInputs),
        seqValues,
        sectionPageCounts: buildSectionPageCounts(newLayout.pages),
        getRunningStyleReferences
      };
      const finalHfOptions = buildHfOptions(newLayout.pages.length, finalHfFieldInputs);
      headerContentForRender = renderHfFromContentOrPm(headerContent, headerContentRId, hfPMs, contentWidth, hfMetricsHeader, finalHfOptions);
      footerContentForRender = renderHfFromContentOrPm(footerContent, footerContentRId, hfPMs, contentWidth, hfMetricsFooter, finalHfOptions);
      firstPageHeaderForRender = hasTitlePg ? renderHfFromContentOrPm(firstPageHeaderContent, firstPageHeaderContentRId, hfPMs, contentWidth, hfMetricsHeader, finalHfOptions) : undefined;
      firstPageFooterForRender = hasTitlePg ? renderHfFromContentOrPm(firstPageFooterContent, firstPageFooterContentRId, hfPMs, contentWidth, hfMetricsFooter, finalHfOptions) : undefined;
      headerContentByRId = renderHeaderFooterContentByRId(document?.package.headers, hfPMs, contentWidth, hfMetricsHeader, finalHfOptions);
      footerContentByRId = renderHeaderFooterContentByRId(document?.package.footers, hfPMs, contentWidth, hfMetricsFooter, finalHfOptions);
    };
    rebuildHeaderFooterForLayout();
    outcome.layout = newLayout;
    recordPhaseDuration("layout-document", phaseStartedAt);
    if (pagesContainer && painter) {
      phaseStartedAt = performance.now();
      const blockLookup = new Map;
      for (let i = 0;i < newBlocks.length; i++) {
        const block = newBlocks[i];
        const measure = newMeasures[i];
        if (block && measure) {
          blockLookup.set(String(block.id), { block, measure });
        }
      }
      for (const area of endnoteAreas?.areas ?? []) {
        for (const [index, block] of area.blocks.entries()) {
          const measure = area.measures[index];
          if (!measure) {
            continue;
          }
          const noteStory = endnoteAreas?.noteStoryByBlockId.get(String(block.id));
          blockLookup.set(String(block.id), {
            block,
            measure,
            ...noteStory === undefined ? {} : { noteStory }
          });
        }
      }
      const continuationSeparator = endnoteAreas?.noteAreas.continuationSeparator;
      if (continuationSeparator) {
        blockLookup.set(String(continuationSeparator.block.id), continuationSeparator);
      }
      outcome.blockLookup = blockLookup;
      const footnotesByPage = hasFootnotes ? buildFootnoteRenderItems(pageFootnoteMap, footnoteContentMap, document) : undefined;
      const renderOpts = {
        ...embeddedFontFamilies,
        ...documentFontFacts === undefined ? {} : { documentFontFacts },
        pageGap,
        showShadow: true,
        blockLookup,
        titlePg: hasTitlePg
      };
      if (showMarginGuides) {
        renderOpts.showMarginGuides = true;
        if (marginGuideColor !== undefined) {
          renderOpts.marginGuideColor = marginGuideColor;
        }
      }
      if (headerContentForRender) {
        renderOpts.headerContent = headerContentForRender;
      }
      if (footerContentForRender) {
        renderOpts.footerContent = footerContentForRender;
      }
      if (firstPageHeaderForRender) {
        renderOpts.firstPageHeaderContent = firstPageHeaderForRender;
      }
      if (firstPageFooterForRender) {
        renderOpts.firstPageFooterContent = firstPageFooterForRender;
      }
      if (headerContentByRId) {
        renderOpts.headerContentByRId = headerContentByRId;
      }
      if (footerContentByRId) {
        renderOpts.footerContentByRId = footerContentByRId;
      }
      if (sectionHeaderFooterRefs === undefined && sectionProperties?.headerDistance !== undefined && sectionProperties.headerDistance !== 0) {
        renderOpts.headerDistance = twipsToPixels(sectionProperties.headerDistance);
      }
      if (sectionHeaderFooterRefs === undefined && sectionProperties?.footerDistance !== undefined && sectionProperties.footerDistance !== 0) {
        renderOpts.footerDistance = twipsToPixels(sectionProperties.footerDistance);
      }
      if (sectionProperties?.pageBorders) {
        renderOpts.pageBorders = sectionProperties.pageBorders;
      }
      if (_theme) {
        renderOpts.theme = _theme;
      }
      if (footnotesByPage !== undefined && footnotesByPage.size > 0) {
        renderOpts.footnotesByPage = footnotesByPage;
      }
      renderOpts.sectionPageCounts = buildSectionPageCounts(newLayout.pages);
      if (runningStyleReferences !== undefined) {
        renderOpts.runningStyleReferences = runningStyleReferences;
      }
      if (document) {
        const watermark = getDocumentWatermark(document);
        if (watermark) {
          renderOpts.watermark = watermark;
        }
        let watermarkByHeaderRId;
        const headers = document.package.headers;
        if (headers) {
          watermarkByHeaderRId = new Map;
          for (const [rId, header] of headers) {
            if (header.watermark) {
              watermarkByHeaderRId.set(rId, header.watermark);
            }
          }
          if (watermarkByHeaderRId.size > 0) {
            renderOpts.watermarkByHeaderRId = watermarkByHeaderRId;
          }
        }
        const pictureSources = new Set([watermark, ...watermarkByHeaderRId?.values() ?? []].filter((candidate) => candidate !== undefined).map((candidate) => resolveWatermarkImageSrc(document, candidate)));
        const watermarkImageSrc = pictureSources.size === 1 ? [...pictureSources].at(0) : undefined;
        if (watermarkImageSrc !== undefined) {
          renderOpts.watermarkImageSrc = watermarkImageSrc;
        }
      }
      if (displayListPagePainter) {
        renderOpts.paintPage = displayListPagePainter({
          layout: newLayout,
          blockLookup,
          doc: pagesContainer.ownerDocument,
          ...document?.package.document.comments === undefined ? {} : { comments: displayCommentsFrom(survivingComments(document)) },
          ...displayListFurnitureFrom(renderOpts),
          ...footnoteContentMap.size === 0 ? {} : { footnoteContentById: footnoteContentMap }
        }).paintPage;
      }
      renderPages(newLayout.pages, pagesContainer, renderOpts);
      recordPhaseDuration("render-pages", phaseStartedAt);
    }
    const measuredFontSet = readFontSetSignature();
    labelMeasureCachesFontSet(measuredFontSet);
    session.artifacts = pendingArtifacts;
    session.lastTemplatePreview = pendingTemplatePreview;
    session.lastEditorState = state;
    session.lastPmDoc = state.doc;
    session.lastMeasureInputs = { ...measureInputs, fontSet: measuredFontSet };
    session.lastNoteFields = pendingNoteFields;
    recordLayoutComplete(reason);
  } catch (error) {
    const invalidHighlights = describeInvalidHighlightMarks(state.doc);
    recordLayoutError(reason, invalidHighlights ? new Error(`${String(error)} Invalid highlights: ${invalidHighlights}`) : error);
    outcome = {};
  }
  syncCoordinator.onLayoutComplete(currentEpoch);
  return outcome;
}
export {
  runLayoutPipelineWithPainter
};
