// src/headless-layout.ts
import { Result, TaggedError } from "better-result";
import { createHash } from "node:crypto";
import { resolveDocumentGridLinePitch } from "./docx/documentGrid.js";
import { createParseWarningCollector } from "./docx/parseContext.js";
import { formatParseWarnings } from "./docx/parseWarningMessage.js";
import { parseDocx } from "./docx/parser.js";
import { buildBookmarkPageMap } from "./fields/bookmarkPages.js";
import { buildBookmarkText } from "./fields/bookmarkText.js";
import { DEFAULT_FIELD_CLOCK } from "./fields/fieldClock.js";
import {
  buildNotePlaces,
  buildStoryFieldValues,
  fieldValuesEqual,
  noteFieldsSettled,
  resolveFieldValues,
  resolveNoteFieldValues,
  unplacedNoteFieldInputs
} from "./fields/resolveFieldValues.js";
import {
  collectRunningStyleReferences
} from "./fields/runningStyleReferences.js";
import { buildSectionPageCounts } from "./fields/sectionPageCounts.js";
import { buildSeqValues } from "./fields/seqValues.js";
import { buildDocumentFontFacts } from "./fonts/documentFontFacts.js";
import { extractEmbeddedFonts } from "./fonts/embeddedFonts.js";
import { buildFontAlternates } from "./fonts/fontAlternates.js";
import {
  prepareEndnoteAreas,
  resolveEndnoteNumbering,
  resolveEndnotePosition,
  spliceEndnoteAreas,
  trailingEndnoteIds
} from "./layout-bridge/convert/endnoteLayout.js";
import {
  buildFootnoteContentMap,
  collectFootnoteRefs,
  computeNoteDisplayNumbers,
  measureFootnoteSeparatorBand,
  remapNoteMarkerText
} from "./layout-bridge/convert/footnoteLayout.js";
import { pushesBodyAlike } from "./layout-bridge/convert/headerFooterBodyClearance.js";
import {
  convertHeaderFooterToContent
} from "./layout-bridge/convert/headerFooterLayout.js";
import { toFlowBlocks } from "./layout-bridge/convert/toFlowBlocks.js";
import { WORD_UNSPECIFIED_FONT_SIZE } from "./layout-bridge/convert/wordFontSize.js";
import { getColumns } from "./layout-bridge/sectionColumns.js";
import {
  footnoteHeadHeights,
  settleFootnoteContinuation
} from "./layout-engine/footnoteContinuation.js";
import { resolveSectionHeaderFooterRefs } from "./layout-engine/headerFooterRefs.js";
import { layoutDocument } from "./layout-engine/index.js";
import { collectRequestedHyphenationDictionaries } from "./layout-engine/measure/hyphenationDictionaries.js";
import { preloadHyphenationDictionaries } from "./layout-engine/measure/hyphenationPreload.js";
import { measureBlocks } from "./layout-engine/measure/measureBlocks.js";
import { NO_FIELD_VALUES } from "./layout-engine/measure/measureParagraph.js";
import { getMeasureProvider } from "./layout-engine/measure/measureProvider.js";
import { settleBodyFloatingWrap } from "./layout-engine/measure/raisedTableWrap.js";
import {
  resolveBodyTableLeadingSpacing,
  resolveEffectiveParagraphSpacingTree
} from "./layout-engine/paragraphSpacing.js";
import { FOOTNOTE_ENTRY_MARGIN_BOTTOM } from "./layout-engine/types.js";
import {
  attachAuthoredMarginsToLayoutPages,
  resolveBodyPageGeometry
} from "./paged-layout/bodyPageGeometry.js";
import {
  resolveDocumentLayoutSettings
} from "./paged-layout/documentLayoutSettings.js";
import {
  getMargins,
  getPageNumbering,
  getPageSize
} from "./paged-layout/sectionGeometry.js";
import { toProseDoc } from "./prosemirror/conversion/toProseDoc.js";
import { needsShaping } from "./shaping/placeRun.js";
import { getShaper } from "./shaping/shaper.js";
import { toArrayBuffer } from "./utils/docxInput.js";
import { ordersRightToLeft } from "./utils/scriptSegments.js";
import { getDocumentWatermark } from "./watermark/index.js";
var HEADLESS_LAYOUT_GAPS = {
  unpaginatedStory: "unpaginatedStory",
  unsettledFields: "unsettledFields",
  unplacedField: "unplacedField"
};
var HeadlessLayoutErrorBase = TaggedError("HeadlessLayoutError");

class HeadlessLayoutError extends HeadlessLayoutErrorBase {
}
var UNPAGINATED_STORIES = {};
var readPaintFeatures = (document) => ({
  pageBorders: (document.package.document.sections ?? []).some((section) => Object.values(section.properties.pageBorders ?? {}).some((border) => border !== undefined)),
  watermark: getDocumentWatermark(document) !== undefined
});
var buildFlowOptions = ({
  document,
  pageContentHeight,
  bodyFlowSettings
}) => {
  const documentFontFacts = buildDocumentFontFacts(document.package.fontTable);
  const options = {
    ...bodyFlowSettings,
    pageContentHeight,
    mathPresentation: "plain-text",
    defaultSize: WORD_UNSPECIFIED_FONT_SIZE,
    fontAlternates: buildFontAlternates(document.package.fontTable),
    ...documentFontFacts === undefined ? {} : { documentFontFacts },
    ...document.package.styles ? { styles: document.package.styles } : {}
  };
  const theme = document.package.theme;
  if (theme) {
    options.theme = theme;
  }
  const finalSectionDocumentGridLinePitchTwips = resolveDocumentGridLinePitch(document.package.document.sections?.at(-1)?.properties.docGrid);
  if (finalSectionDocumentGridLinePitchTwips !== undefined) {
    options.finalSectionDocumentGridLinePitchTwips = finalSectionDocumentGridLinePitchTwips;
  }
  return options;
};
var readsMirrorMargins = (settings) => settings?.mirrorMargins === true;
var buildBlockLookup = (blocks, measures) => new Map(blocks.flatMap((block, index) => {
  const measure = measures.at(index);
  return measure === undefined ? [] : [[String(block.id), { block, measure }]];
}));
var buildStoryOptions = (flowOptions, storyFlowSettings) => ({
  ...storyFlowSettings,
  ...flowOptions.mathPresentation === undefined ? {} : { mathPresentation: flowOptions.mathPresentation },
  ...flowOptions.documentFontFacts === undefined ? {} : { documentFontFacts: flowOptions.documentFontFacts },
  ...flowOptions.embeddedFontFamilyMap === undefined ? {} : { embeddedFontFamilyMap: flowOptions.embeddedFontFamilyMap },
  ...flowOptions.defaultSize === undefined ? {} : { defaultSize: flowOptions.defaultSize },
  ...flowOptions.styles === undefined ? {} : { styles: flowOptions.styles },
  ...flowOptions.theme === undefined ? {} : { theme: flowOptions.theme },
  ...flowOptions.fontAlternates === undefined ? {} : { fontAlternates: flowOptions.fontAlternates }
});
var MAX_LAYOUT_PASSES = 3;
var storiesPushBodyAlike = (before, after) => before.size === after.size && [...before].every(([rId, content]) => {
  const next = after.get(rId);
  return next !== undefined && pushesBodyAlike(content, next);
});
var convertStories = ({
  parts,
  contentWidth,
  metrics,
  storyOptions,
  pageCount,
  clock,
  inputs
}) => {
  const contentByRId = new Map;
  for (const [rId, part] of parts ?? []) {
    const content = convertHeaderFooterToContent(part, contentWidth, metrics, {
      ...storyOptions,
      resolveFields: (blocks) => buildStoryFieldValues({
        blocks,
        pageCount,
        clock,
        ...inputs === undefined ? {} : { inputs }
      }),
      measureBlocks: (blocks, width, fieldValues) => measureBlocks(blocks, width, fieldValues, undefined, undefined, {
        allowEndTabOverflow: true
      }),
      rId
    });
    if (content) {
      contentByRId.set(rId, content);
    }
  }
  return contentByRId;
};
var collectEmptyParts = ({
  headers,
  footers
}) => new Set([...headers ?? [], ...footers ?? []].filter(([, { content, verbatimXml }]) => content.length === 0 && verbatimXml !== undefined).map(([rId]) => rId));
var collectWatermarks = (headers) => {
  const byRId = new Map;
  for (const [rId, header] of headers ?? []) {
    if (header.watermark) {
      byRId.set(rId, header.watermark);
    }
  }
  return byRId;
};
var resolveWatermarkImageSrc = (document, watermark) => {
  if (watermark?.kind !== "picture" || watermark.imageTargetExternal === true) {
    return;
  }
  const target = watermark.imageTarget;
  return target === undefined ? undefined : document.package.media?.get(target)?.dataUrl;
};
var embeddedFontNonce = (source) => createHash("sha256").update(new Uint8Array(source)).digest("hex").slice(0, NONCE_LENGTH);
var NONCE_LENGTH = 12;
var declaresEmbeddedFonts = (document) => (document.package.fontTable?.fonts ?? []).some((font) => font.embedRegular !== undefined || font.embedBold !== undefined || font.embedItalic !== undefined || font.embedBoldItalic !== undefined);
var somePackageRecord = (value, test) => {
  if (Array.isArray(value) || value instanceof Map) {
    for (const child of value.values()) {
      if (somePackageRecord(child, test)) {
        return true;
      }
    }
    return false;
  }
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const entries = Object.entries(value);
  return test(entries) || entries.some(([, child]) => somePackageRecord(child, test));
};
var RIGHT_TO_LEFT_NUMBER_FORMATS = new Set([
  "hebrew1",
  "hebrew2",
  "arabicAlpha",
  "arabicAbjad"
]);
var packageNeedsShaping = (value) => somePackageRecord(value, (entries) => {
  const statesRightToLeft = entries.some(([key, child]) => (key === "bidi" || key === "rtl") && child === true || key === "direction" && child === "rtl" || key === "numFmt" && typeof child === "string" && RIGHT_TO_LEFT_NUMBER_FORMATS.has(child) || key === "lvlText" && typeof child === "string" && ordersRightToLeft(child));
  if (statesRightToLeft) {
    return true;
  }
  const text = entries.find(([key]) => key === "text")?.[1];
  const kind = entries.find(([key]) => key === "type")?.[1];
  return kind === "text" && typeof text === "string" && (needsShaping(text) || ordersRightToLeft(text));
});
var layoutDocxHeadless = async (input, options = {}) => {
  const providerCheck = Result.try(() => getMeasureProvider().getFontMetrics({ fontSize: 11 }));
  if (providerCheck.isErr()) {
    return Result.err(new HeadlessLayoutError({
      message: "No MeasureProvider is installed. Install one (installHeadlessMeasureProvider on a " + "server, installCanvasMeasureProvider in a browser) before laying out.",
      cause: providerCheck.error
    }));
  }
  const parsed = await Result.tryPromise({
    try: () => parseDocx(input, { preloadFonts: false }),
    catch: (cause) => new HeadlessLayoutError({
      message: "The package could not be parsed.",
      cause
    })
  });
  if (parsed.isErr()) {
    return Result.err(parsed.error);
  }
  const document = parsed.value;
  const { context: projectionContext, warnings: projectionWarnings } = createParseWarningCollector("word/document.xml");
  const projected = Result.try(() => toProseDoc(document, {
    ...document.package.styles ? { styles: document.package.styles } : {},
    ...document.package.theme ? { theme: document.package.theme } : {},
    warn: projectionContext.warn
  }));
  if (projected.isErr()) {
    return Result.err(new HeadlessLayoutError({
      message: "The document could not be projected to the editable model.",
      cause: projected.error
    }));
  }
  const recorded = projectionWarnings();
  if (recorded.length > 0) {
    document.parseWarnings = [...document.parseWarnings ?? [], ...recorded];
    document.warnings = [
      ...document.warnings ?? [],
      ...formatParseWarnings(recorded)
    ];
  }
  if (packageNeedsShaping(document.package)) {
    const loaded = await Result.tryPromise({
      try: () => getShaper(),
      catch: (cause) => new HeadlessLayoutError({
        message: "The text shaper could not be loaded, and this document needs one.",
        cause
      })
    });
    if (loaded.isErr()) {
      return Result.err(loaded.error);
    }
  }
  const sections = document.package.document.sections ?? [];
  const sectionProperties = sections.map(({ properties }) => properties);
  const firstSection = sections.at(0)?.properties;
  const finalSection = sections.at(-1)?.properties ?? firstSection;
  const pageSize = getPageSize(firstSection);
  const margins = getMargins(firstSection, document.package.settings);
  const contentWidth = pageSize.w - margins.left - margins.right;
  const pageContentHeight = pageSize.h - margins.top - margins.bottom;
  const endnotePosition = resolveEndnotePosition(document.package.settings?.endnotePr?.position, finalSection);
  const documentLayoutSettings = resolveDocumentLayoutSettings(document.package.settings);
  const flowOptions = buildFlowOptions({
    document,
    pageContentHeight,
    bodyFlowSettings: documentLayoutSettings.bodyFlowOptions
  });
  const bodyTrailingEndnoteIds = trailingEndnoteIds(document.package.endnotes, endnotePosition);
  if (bodyTrailingEndnoteIds.size > 0) {
    flowOptions.trailingEndnoteIds = bodyTrailingEndnoteIds;
  }
  const storyOptions = {
    ...buildStoryOptions(flowOptions, documentLayoutSettings.storyFlowOptions),
    ...document.package.numbering === undefined ? {} : { numbering: document.package.numbering }
  };
  const convertHeadersAndFooters = (fields) => {
    const shared = { contentWidth, storyOptions, ...fields };
    return {
      headerContentByRId: convertStories({
        ...shared,
        parts: document.package.headers,
        metrics: { section: "header", pageSize, margins }
      }),
      footerContentByRId: convertStories({
        ...shared,
        parts: document.package.footers,
        metrics: { section: "footer", pageSize, margins }
      })
    };
  };
  const layOutOnce = (estimate) => {
    const noteStories = [];
    const noteInputs = estimate.notes ?? unplacedNoteFieldInputs(estimate.pageCount, estimate.clock);
    const noteOptions = {
      ...storyOptions,
      measureBlocks: (blocks, width, fieldValues) => measureBlocks(blocks, width, fieldValues),
      resolveFields: (blocks, note) => {
        const values = resolveNoteFieldValues(blocks, note, noteInputs);
        noteStories.push({ blocks, note, values });
        return values;
      }
    };
    const laidOut = Result.try(() => {
      const authored = toFlowBlocks(projected.value, flowOptions);
      const footnotes = document.package.footnotes ?? [];
      const endnotes = document.package.endnotes ?? [];
      const footnoteRefs = collectFootnoteRefs(authored);
      const footnoteNumbers = computeNoteDisplayNumbers(footnotes, footnoteRefs.map((ref) => ref.footnoteId));
      const endnoteNumbering = resolveEndnoteNumbering({
        blocks: authored,
        endnotes,
        sections: sectionProperties,
        defaults: document.package.settings?.endnotePr
      });
      const numbered = remapNoteMarkerText(authored, {
        footnoteNumbers,
        endnoteTexts: endnoteNumbering.displayTexts
      });
      const leadingSpacing = resolveBodyTableLeadingSpacing(numbered);
      const sectionHeaderFooterRefs = resolveSectionHeaderFooterRefs(document);
      const estimatedStories = convertHeadersAndFooters(estimate);
      const firstRefs = sectionHeaderFooterRefs?.at(0);
      const pageGeometry = resolveBodyPageGeometry({
        blocks: leadingSpacing,
        pageSize,
        margins,
        columns: getColumns(firstSection),
        pageNumbering: getPageNumbering(firstSection),
        sections: sectionProperties,
        finalSection,
        settings: document.package.settings,
        sectionHeaderFooterRefs,
        header: firstRefs?.headerDefault ? estimatedStories.headerContentByRId.get(firstRefs.headerDefault) : undefined,
        footer: firstRefs?.footerDefault ? estimatedStories.footerContentByRId.get(firstRefs.footerDefault) : undefined,
        ...estimatedStories
      });
      const measures = pageGeometry.measure(pageGeometry.blocks, estimate.bodyFields ?? NO_FIELD_VALUES);
      const blocks = resolveEffectiveParagraphSpacingTree(pageGeometry.blocks);
      const footnoteContentById = footnoteRefs.length === 0 ? undefined : buildFootnoteContentMap(footnotes, footnoteRefs, contentWidth, noteOptions);
      const measureSeparator = (story) => footnoteContentById === undefined ? undefined : measureFootnoteSeparatorBand(story, contentWidth, noteOptions);
      const footnoteSeparator = measureSeparator(document.package.footnoteSeparator);
      const footnoteContinuationSeparator = measureSeparator(document.package.footnoteContinuationSeparator);
      const footnoteHeightById = new Map;
      for (const [id, content] of footnoteContentById ?? []) {
        footnoteHeightById.set(id, content.height + FOOTNOTE_ENTRY_MARGIN_BOTTOM);
      }
      const endnoteAreas = prepareEndnoteAreas({
        blocks,
        endnotes,
        ...endnoteNumbering,
        position: endnotePosition,
        sections: sectionProperties,
        gutterSettings: document.package.settings,
        separatorStories: {
          separator: document.package.endnoteSeparator,
          continuationSeparator: document.package.endnoteContinuationSeparator
        },
        options: noteOptions
      });
      const layoutOptions = {
        ...pageGeometry.layoutOptions,
        ...documentLayoutSettings.layoutOptions,
        sectionVerticalAlignments: sections.map(({ properties }) => properties.verticalAlign),
        pageGap: options.pageGap ?? 0,
        titlePage: firstSection?.titlePg === true,
        evenAndOddHeaders: document.package.settings?.evenAndOddHeaders === true,
        mirrorMargins: readsMirrorMargins(document.package.settings),
        ...footnoteHeightById.size === 0 || footnoteContentById === undefined ? {} : {
          ...footnoteSeparator === undefined ? {} : { footnoteSeparator },
          footnoteHeightById,
          footnoteHeadHeightById: footnoteHeadHeights(footnoteContentById, footnoteHeightById),
          footnoteContinuation: { trailingPages: 0 }
        },
        ...endnoteAreas === undefined ? {} : { noteAreas: endnoteAreas.noteAreas }
      };
      const settled = settleBodyFloatingWrap({
        blocks,
        measures,
        layout: (bodyMeasures) => {
          const flow = spliceEndnoteAreas(blocks, bodyMeasures, endnoteAreas);
          return layoutDocument(flow.blocks, flow.measures, layoutOptions);
        },
        measure: (inputs) => pageGeometry.measure(blocks, estimate.bodyFields ?? NO_FIELD_VALUES, inputs)
      });
      const flow = spliceEndnoteAreas(blocks, settled.measures, endnoteAreas);
      const paginated = layoutOptions.footnoteContinuation === undefined || footnoteContentById === undefined ? settled.layout : settleFootnoteContinuation({
        layout: settled.layout,
        contentById: footnoteContentById,
        continuationSeparator: footnoteContinuationSeparator,
        used: { carriedHeights: undefined, trailingPages: 0 },
        relayout: (carriedHeights, trailingPages) => layoutDocument(flow.blocks, flow.measures, {
          ...layoutOptions,
          ...carriedHeights === undefined ? {} : { footnoteCarriedHeights: carriedHeights },
          footnoteContinuation: { trailingPages }
        })
      }).layout;
      const blockLookup = buildBlockLookup(flow.blocks, flow.measures);
      for (const [blockId, noteStory] of endnoteAreas?.noteStoryByBlockId ?? []) {
        const entry = blockLookup.get(blockId);
        if (entry !== undefined) {
          entry.noteStory = noteStory;
        }
      }
      const continuationSeparator = endnoteAreas?.noteAreas.continuationSeparator;
      if (continuationSeparator !== undefined) {
        blockLookup.set(String(continuationSeparator.block.id), continuationSeparator);
      }
      return {
        layout: attachAuthoredMarginsToLayoutPages(paginated, {
          authoredMargins: margins,
          mirrorMargins: readsMirrorMargins(document.package.settings),
          sectionPropertiesForMargins: sectionProperties,
          gutterSettings: document.package.settings
        }),
        blockLookup,
        footnoteContentById,
        blocks,
        bodyMeasures: settled.measures,
        estimatedStories
      };
    });
    if (laidOut.isErr()) {
      return Result.err(new HeadlessLayoutError({
        message: "The document could not be paginated.",
        cause: laidOut.error
      }));
    }
    const {
      layout,
      blockLookup,
      footnoteContentById,
      blocks,
      bodyMeasures,
      estimatedStories
    } = laidOut.value;
    const stories = Result.try(() => {
      const pageCount = layout.pages.length;
      const { clock } = estimate;
      const styleReferences = {};
      const getRunningStyleReferences = () => styleReferences.value ??= collectRunningStyleReferences({
        pages: layout.pages,
        blocks,
        styles: document.package.styles
      });
      const seqValues = buildSeqValues(blocks);
      const inputs = {
        bookmarkPages: buildBookmarkPageMap(layout.pages, blocks),
        bookmarkText: buildBookmarkText(blocks, estimate.bodyFields === undefined ? { seqValues } : { fieldValues: estimate.bodyFields, seqValues }),
        seqValues,
        sectionPageCounts: buildSectionPageCounts(layout.pages),
        getRunningStyleReferences
      };
      const shared = {
        ...inputs,
        totalPages: pageCount,
        clock
      };
      const body = resolveFieldValues({
        blocks,
        measures: bodyMeasures,
        pages: layout.pages,
        shared
      });
      const notes = {
        places: buildNotePlaces(layout.pages, (blockId) => blockLookup.get(String(blockId))?.noteStory),
        shared
      };
      const fields = {
        pageCount,
        clock,
        inputs,
        bodyFields: body.values,
        notes
      };
      const { headerContentByRId, footerContentByRId } = convertHeadersAndFooters(fields);
      return {
        fields,
        settled: storiesPushBodyAlike(estimatedStories.headerContentByRId, headerContentByRId) && storiesPushBodyAlike(estimatedStories.footerContentByRId, footerContentByRId) && (estimate.bodyFields === undefined ? !body.changed : fieldValuesEqual(estimate.bodyFields, body.values)) && noteFieldsSettled(noteStories, notes),
        headerContentByRId,
        footerContentByRId,
        runningStyleReferences: styleReferences.value,
        unplacedFields: body.unplaced
      };
    });
    if (stories.isErr()) {
      return Result.err(new HeadlessLayoutError({
        message: "The header and footer stories could not be laid out.",
        cause: stories.error
      }));
    }
    return Result.ok({
      layout,
      blockLookup,
      footnoteContentById,
      ...stories.value
    });
  };
  const layOut = () => {
    let laidOut = layOutOnce({
      pageCount: 1,
      clock: options.clock ?? DEFAULT_FIELD_CLOCK
    });
    let layouts = 1;
    while (layouts < MAX_LAYOUT_PASSES && laidOut.isOk() && !laidOut.value.settled) {
      laidOut = layOutOnce(laidOut.value.fields);
      layouts += 1;
    }
    return laidOut.isErr() ? Result.err(laidOut.error) : Result.ok({ ...laidOut.value, layouts });
  };
  let pass = collectRequestedHyphenationDictionaries(layOut);
  if (pass.missing.size > 0) {
    const loaded = await preloadHyphenationDictionaries(pass.missing);
    if (loaded.isErr()) {
      return Result.err(new HeadlessLayoutError({
        message: "A hyphenation dictionary could not be loaded, and this document needs one.",
        cause: loaded.error
      }));
    }
    pass = collectRequestedHyphenationDictionaries(layOut);
  }
  if (pass.result.isErr()) {
    return Result.err(pass.result.error);
  }
  const {
    layout,
    blockLookup,
    footnoteContentById,
    runningStyleReferences,
    headerContentByRId,
    footerContentByRId,
    settled,
    layouts,
    unplacedFields
  } = pass.result.value;
  const unsettled = settled ? [] : [
    {
      kind: HEADLESS_LAYOUT_GAPS.unsettledFields,
      layouts,
      detail: `fields or header and footer heights still moved after ${String(layouts)} layouts, so a page number may name the page it was on in the layout before`
    }
  ];
  const unplaced = unplacedFields.map(({ pmStart, detail }) => ({
    kind: HEADLESS_LAYOUT_GAPS.unplacedField,
    pmStart,
    detail
  }));
  const embeddedFonts = declaresEmbeddedFonts(document) ? await Result.tryPromise({
    try: async () => {
      const source = await toArrayBuffer(input);
      return extractEmbeddedFonts(source, embeddedFontNonce(source));
    },
    catch: (cause) => new HeadlessLayoutError({
      message: "The package's embedded fonts could not be extracted.",
      cause
    })
  }) : Result.ok([]);
  if (embeddedFonts.isErr()) {
    return Result.err(embeddedFonts.error);
  }
  const watermark = getDocumentWatermark(document);
  const watermarksByHeader = collectWatermarks(document.package.headers);
  const pictureSources = new Set([watermark, ...watermarksByHeader.values()].filter((candidate) => candidate !== undefined).map((candidate) => resolveWatermarkImageSrc(document, candidate)));
  const watermarkImageSrc = pictureSources.size === 1 ? [...pictureSources].at(0) : undefined;
  const pageBorders = firstSection?.pageBorders;
  return Result.ok({
    layout,
    blockLookup,
    document,
    proseDoc: projected.value,
    documentFeatures: readPaintFeatures(document),
    furniture: {
      ...flowOptions.documentFontFacts === undefined ? {} : { documentFontFacts: flowOptions.documentFontFacts },
      ...pageBorders === undefined ? {} : { pageBorders },
      ...document.package.theme === undefined ? {} : { theme: document.package.theme },
      ...watermark === undefined ? {} : { watermark },
      watermarkByHeaderRId: watermarksByHeader,
      ...watermarkImageSrc === undefined ? {} : { watermarkImageSrc },
      headerContentByRId,
      footerContentByRId,
      emptyHeaderFooterRIds: collectEmptyParts(document.package),
      ...runningStyleReferences === undefined ? {} : { runningStyleReferences },
      titlePg: firstSection?.titlePg === true,
      ...footnoteContentById === undefined ? {} : {
        footnoteContentById
      }
    },
    embeddedFonts: embeddedFonts.value,
    unsupported: [
      ...Object.values(UNPAGINATED_STORIES),
      ...unsettled,
      ...unplaced
    ]
  });
};
export {
  HEADLESS_LAYOUT_GAPS,
  HeadlessLayoutError,
  layoutDocxHeadless
};
