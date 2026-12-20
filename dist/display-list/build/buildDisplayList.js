// src/display-list/build/buildDisplayList.ts
import { headingLevelOf } from "@stll/docx-core/model";
import { layoutPageFieldContext } from "../../fields/paintedFieldText.js";
import { buildSectionPageCounts } from "../../fields/sectionPageCounts.js";
import {
  PAGE_LAYERS_OVER_BODY,
  PAGE_LAYERS_UNDER_BODY
} from "../../layout-painter/pagePaintLayers.js";
import { adjacentParagraphNeighbor } from "../../utils/paragraphGrouping.js";
import {
  pageHorizontalColumns,
  paragraphInlinePictureViewport
} from "../../utils/paragraphInlineLayout.js";
import { HIT_REGION_KINDS } from "../primitives.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { AuthorColorTable } from "./buildContext.js";
import { DOC_CANVAS } from "./colors.js";
import {
  collectFloatingImages,
  pageGeometryOf
} from "./floatingImages.js";
import { FontTable } from "./fontTable.js";
import { paintPageFurniture } from "./furniture.js";
import {
  ImageTable,
  paintImageFragment
} from "./imagePrimitives.js";
import {
  paintColumnSeparators,
  paintFlowedNoteSeparators,
  paintPageBackground
} from "./pageFurniture.js";
import { paintParagraphFragment } from "./paragraphPrimitives.js";
import { blockRegion, createPageComposer } from "./regions.js";
import { paintTableFragment } from "./tablePrimitives.js";
import { paintTextBoxFragment } from "./textBoxPrimitives.js";
import { UnsupportedCollector, unsupportedItem } from "./unsupported.js";
var FIRST_PAGE_INDEX = 0;
var DOCUMENT_FEATURE_GAPS = [
  [
    "pageBorders",
    "w:pgBorders reach the painter through render options, not through Layout, and none were supplied to the builder"
  ],
  [
    "watermark",
    "watermarks reach the painter through render options, not through Layout, and none was supplied to the builder"
  ]
];
var rectKey = ({ xPx, yPx, widthPx, heightPx }) => `${String(xPx)}:${String(yPx)}:${String(widthPx)}:${String(heightPx)}`;
var dedupeRects = (rects) => {
  const seen = new Set;
  const unique = [];
  for (const rect of rects) {
    const key = rectKey(rect);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(rect);
  }
  return unique;
};
var buildCommentAnnotations = (commentsById, commentRects) => {
  const annotations = [];
  for (const [commentId, rects] of commentRects) {
    const comment = commentsById.get(commentId);
    if (comment === undefined) {
      continue;
    }
    const uniqueRects = dedupeRects(rects);
    if (uniqueRects.length === 0) {
      continue;
    }
    annotations.push({
      commentId,
      rects: uniqueRects,
      contents: comment.contents,
      author: comment.author
    });
  }
  return annotations;
};
var paragraphTextOf = (block) => block.runs.map((run) => run.kind === "text" ? run.text : "").join("").trim();
var collectDocumentTargets = (layout, blockLookup) => {
  const bookmarkTargets = new Map;
  const outline = [];
  for (const [pageIndex, page] of layout.pages.entries()) {
    for (const fragment of page.fragments) {
      if (fragment.kind !== "paragraph") {
        continue;
      }
      const block = blockLookup.get(String(fragment.blockId))?.block;
      if (block?.kind !== "paragraph") {
        continue;
      }
      for (const name of block.bookmarks ?? []) {
        if (!bookmarkTargets.has(name)) {
          bookmarkTargets.set(name, {
            kind: "page",
            pageIndex,
            yPx: fragment.y
          });
        }
      }
      const level = headingLevelOf(block.attrs?.outlineLevel);
      if (level !== undefined && fragment.continuesFromPrev !== true) {
        const title = paragraphTextOf(block);
        if (title.length > 0) {
          outline.push({ title, level, pageIndex, yPx: fragment.y });
        }
      }
    }
  }
  return { bookmarkTargets, outline };
};
var paintFragment = ({
  fragment,
  geometry,
  entry,
  context,
  composer,
  prevFragment,
  prevEntry,
  nextFragment,
  nextEntry,
  inlinePictureViewport
}) => {
  const { block, measure } = entry;
  const mismatch = () => {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.measureMismatch,
      pageIndex: context.pageIndex,
      detail: `${fragment.kind} fragment ${String(fragment.blockId)} has a ${block.kind} block and a ${measure.kind} measure`,
      item: unsupportedItem(context, fragment.blockId)
    });
  };
  switch (fragment.kind) {
    case "paragraph": {
      if (block.kind !== "paragraph" || measure.kind !== "paragraph") {
        mismatch();
        return;
      }
      const prevParagraph = adjacentParagraphNeighbor(fragment, prevFragment, prevEntry?.block, "prev");
      const nextParagraph = adjacentParagraphNeighbor(fragment, nextFragment, nextEntry?.block, "next");
      paintParagraphFragment({
        fragment,
        block,
        measure,
        context,
        composer,
        ...inlinePictureViewport === undefined ? {} : { inlinePictureViewport },
        ...prevParagraph === undefined ? {} : { prevParagraph },
        ...nextParagraph === undefined ? {} : { nextParagraph }
      });
      return;
    }
    case "table":
      if (block.kind === "table" && measure.kind === "table") {
        paintTableFragment({
          fragment,
          block,
          measure,
          context,
          composer,
          pageGeometry: geometry,
          paintTextBox: paintTextBoxFragment
        });
        return;
      }
      mismatch();
      return;
    case "image":
      if (block.kind === "image") {
        composer.push(paintImageFragment(fragment, block, context));
        return;
      }
      mismatch();
      return;
    case "textBox":
      if (block.kind === "textBox" && measure.kind === "textBox") {
        paintTextBoxFragment({ composer, fragment, block, measure, context });
        return;
      }
      mismatch();
      return;
    default: {
      const unreachable = fragment;
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.fragmentKind,
        pageIndex: context.pageIndex,
        detail: `fragment kind ${JSON.stringify(unreachable)} has no builder`
      });
    }
  }
};
var paintFloats = (composer, placements) => {
  for (const { region, primitives } of placements) {
    composer.region(region, () => {
      composer.push(primitives);
    });
  }
};
var flowedNoteStoryOf = (entry) => entry?.noteStory === undefined ? undefined : { kind: entry.noteStory.kind, id: entry.noteStory.noteId };
var buildPage = ({
  cellTextMode,
  splitRowText,
  splitFootnoteText,
  page,
  pageIndex,
  totalPages,
  sectionPageCounts,
  blockLookup,
  pageBackground,
  bookmarkTargets,
  fonts,
  images,
  unsupported,
  authorColors,
  furniture,
  commentsById
}) => {
  const links = [];
  const commentRects = new Map;
  const context = {
    cellTextMode,
    splitRowText,
    splitFootnoteText,
    fonts,
    images,
    unsupported,
    authorColors,
    links,
    commentRects,
    bookmarkTargets,
    story: { kind: "body" },
    pageIndex,
    ...layoutPageFieldContext({
      page,
      totalPages,
      sectionPageCounts,
      runningStyleReferences: furniture.runningStyleReferences
    })
  };
  const entries = page.fragments.map((fragment) => blockLookup.get(String(fragment.blockId)));
  const geometry = pageGeometryOf(page);
  const paperPictureViewport = { left: 0, right: page.size.w };
  const pictureColumns = pageHorizontalColumns({
    layout: page.columns,
    contentLeft: page.margins.left,
    contentWidth: page.size.w - page.margins.left - page.margins.right
  });
  const placedFloats = new Set;
  const behindFloats = [];
  const frontFloats = [];
  for (const [index, fragment] of page.fragments.entries()) {
    const entry = entries[index];
    const block = entry?.block;
    if (fragment.kind !== "paragraph" || block?.kind !== "paragraph") {
      continue;
    }
    const story = flowedNoteStoryOf(entry);
    for (const placement of collectFloatingImages({
      block,
      fragmentYPx: fragment.y,
      geometry,
      context: story === undefined ? context : { ...context, story },
      placed: placedFloats
    })) {
      (placement.behindDoc ? behindFloats : frontFloats).push(placement);
    }
  }
  const pageFurniture = paintPageFurniture({
    page,
    furniture,
    context
  });
  const composer = createPageComposer();
  const paintLayer = {
    background: (into) => {
      into.push([paintPageBackground(page, pageBackground)]);
    },
    ...pageFurniture.layers
  };
  for (const layer of PAGE_LAYERS_UNDER_BODY) {
    paintLayer[layer](composer);
  }
  paintFloats(composer, behindFloats);
  composer.region({
    kind: HIT_REGION_KINDS.pageContent,
    rect: {
      xPx: page.margins.left,
      yPx: page.margins.top,
      widthPx: page.size.w - page.margins.left - page.margins.right,
      heightPx: page.size.h - page.margins.top - page.margins.bottom
    }
  }, () => {
    for (const [index, fragment] of page.fragments.entries()) {
      const entry = entries[index];
      if (!entry) {
        unsupported.report({
          construct: UNSUPPORTED_CONSTRUCT.missingBlock,
          pageIndex,
          detail: `no block lookup entry for ${fragment.kind} fragment ${String(fragment.blockId)}`,
          item: unsupportedItem(context, fragment.blockId)
        });
        continue;
      }
      const paint = (fragmentContext) => {
        const inlinePictureViewport = fragment.kind === "paragraph" && entry.block.kind === "paragraph" ? paragraphInlinePictureViewport({
          block: entry.block,
          fragment,
          paper: paperPictureViewport,
          columns: pictureColumns
        }) : undefined;
        composer.region(blockRegion({
          fragment,
          kind: FRAGMENT_REGION_KIND[fragment.kind],
          context: fragmentContext
        }), () => {
          paintFragment({
            fragment,
            geometry,
            entry,
            context: fragmentContext,
            composer,
            prevFragment: page.fragments[index - 1],
            prevEntry: entries[index - 1],
            nextFragment: page.fragments[index + 1],
            nextEntry: entries[index + 1],
            ...inlinePictureViewport === undefined ? {} : { inlinePictureViewport }
          });
        });
      };
      const story = flowedNoteStoryOf(entry);
      if (story === undefined) {
        paint(context);
        continue;
      }
      composer.region({
        kind: HIT_REGION_KINDS.note,
        rect: {
          xPx: fragment.x,
          yPx: fragment.y,
          widthPx: fragment.width,
          heightPx: fragment.height
        },
        model: { story }
      }, () => {
        paint({ ...context, story });
      });
    }
  });
  paintFloats(composer, frontFloats);
  composer.push(paintColumnSeparators(page));
  composer.push(paintFlowedNoteSeparators(page));
  pageFurniture.footnoteBand(composer);
  for (const layer of PAGE_LAYERS_OVER_BODY) {
    paintLayer[layer](composer);
  }
  return {
    pageNumber: page.number,
    widthPx: page.size.w,
    heightPx: page.size.h,
    orientation: page.orientation ?? (page.size.w > page.size.h ? "landscape" : "portrait"),
    primitives: composer.primitives(),
    regions: composer.regions(),
    links,
    comments: buildCommentAnnotations(commentsById, commentRects)
  };
};
var FRAGMENT_REGION_KIND = {
  paragraph: HIT_REGION_KINDS.paragraph,
  table: HIT_REGION_KINDS.table,
  image: HIT_REGION_KINDS.image,
  textBox: HIT_REGION_KINDS.textBox
};
var SUPPLIED_BY = {
  pageBorders: (furniture) => furniture.pageBorders !== undefined,
  watermark: (furniture) => furniture.watermark !== undefined || furniture.watermarkByHeaderRId !== undefined
};
var createDisplayListBuilder = ({
  cellTextMode = "interactive",
  splitRowText = "complete",
  splitFootnoteText = "complete",
  layout,
  blockLookup,
  metadata,
  pageBackground,
  documentFeatures,
  embeddedFonts,
  readVectorPicture,
  readTiffImage,
  comments,
  ...furniture
}) => {
  const fonts = new FontTable(embeddedFonts ?? []);
  const images = new ImageTable(readVectorPicture === undefined ? undefined : (svg) => {
    const read = readVectorPicture({ svg, fonts, images });
    return read.isOk() ? { status: "drawn", picture: read.value } : { status: "undrawable", reason: read.error.message };
  }, readTiffImage);
  const unsupported = new UnsupportedCollector;
  const authorColors = new AuthorColorTable;
  const { bookmarkTargets, outline } = collectDocumentTargets(layout, blockLookup);
  const commentsById = new Map;
  for (const comment of comments ?? []) {
    commentsById.set(comment.id, comment);
  }
  if (layout.pages.length > 0) {
    for (const [feature, detail] of DOCUMENT_FEATURE_GAPS) {
      if (SUPPLIED_BY[feature](furniture)) {
        continue;
      }
      if (documentFeatures !== undefined && !documentFeatures[feature]) {
        continue;
      }
      unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT[feature],
        pageIndex: FIRST_PAGE_INDEX,
        scope: "document",
        detail
      });
    }
  }
  const sectionPageCounts = buildSectionPageCounts(layout.pages);
  const built = new Map;
  const pageAt = (pageIndex) => {
    const existing = built.get(pageIndex);
    if (existing !== undefined) {
      return existing;
    }
    const page = layout.pages[pageIndex];
    if (page === undefined) {
      return;
    }
    const display = buildPage({
      cellTextMode,
      splitRowText,
      splitFootnoteText,
      page,
      pageIndex,
      totalPages: layout.pages.length,
      sectionPageCounts,
      blockLookup,
      pageBackground: pageBackground ?? DOC_CANVAS,
      bookmarkTargets,
      fonts,
      images,
      unsupported,
      authorColors,
      furniture,
      commentsById
    });
    built.set(pageIndex, display);
    return display;
  };
  return {
    pageCount: layout.pages.length,
    pageAt,
    snapshot: () => ({
      pages: [...built.entries()].sort(([left], [right]) => left - right).map(([, page]) => page),
      fonts: fonts.snapshot(),
      images: images.snapshot(),
      outline,
      metadata: metadata ?? {},
      unsupported: unsupported.snapshot()
    }),
    imageOf: (src) => images.internedAs(src)
  };
};
var buildDisplayList = (options) => buildEveryPage(options).snapshot();
var buildEveryPage = (options) => {
  const builder = createDisplayListBuilder(options);
  for (let pageIndex = 0;pageIndex < builder.pageCount; pageIndex += 1) {
    builder.pageAt(pageIndex);
  }
  return builder;
};
export {
  buildDisplayList,
  buildEveryPage,
  createDisplayListBuilder
};
