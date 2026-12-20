// src/display-list/build/pageFurniture.ts
import {
  footnoteSeparatorBandOf,
  NOTE_SEPARATOR_RULE_THICKNESS
} from "../../layout-engine/types.js";
import {
  calculateFootnoteAreaRenderHeight,
  footnoteAreaSeparatorWidthFraction
} from "../../layout-painter/renderPage.js";
import { HIT_REGION_KINDS } from "../primitives.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { DOC_CANVAS_TEXT } from "./colors.js";
import { createPageComposer } from "./regions.js";
import { paintFootnoteBlocks } from "./storyPrimitives.js";
var COLUMN_SEPARATOR_WIDTH_PX = 0.5;
var paintPageBackground = (page, fill) => ({
  kind: "rect",
  rect: { xPx: 0, yPx: 0, widthPx: page.size.w, heightPx: page.size.h },
  fill
});
var paintColumnSeparators = (page) => {
  const columns = page.columns;
  if (!columns?.separator || columns.count <= 1) {
    return [];
  }
  const contentWidthPx = page.size.w - page.margins.left - page.margins.right;
  const contentHeightPx = page.size.h - page.margins.top - page.margins.bottom;
  const columnWidthPx = (contentWidthPx - (columns.count - 1) * columns.gap) / columns.count;
  const primitives = [];
  for (let column = 0;column < columns.count - 1; column += 1) {
    const offsetPx = (column + 1) * columnWidthPx + column * columns.gap + columns.gap / 2;
    primitives.push({
      kind: "rect",
      rect: {
        xPx: page.margins.left + offsetPx,
        yPx: page.margins.top,
        widthPx: COLUMN_SEPARATOR_WIDTH_PX,
        heightPx: contentHeightPx
      },
      fill: DOC_CANVAS_TEXT
    });
  }
  return primitives;
};
var paintFlowedNoteSeparators = (page) => (page.noteSeparators ?? []).map((rule) => ({
  kind: "rect",
  rect: {
    xPx: rule.x,
    yPx: rule.y,
    widthPx: rule.width,
    heightPx: NOTE_SEPARATOR_RULE_THICKNESS
  },
  fill: DOC_CANVAS_TEXT
}));
var paintFootnoteArea = ({
  composer,
  page,
  context,
  contentById
}) => {
  const reservedHeightPx = page.footnoteReservedHeight ?? 0;
  const noteIds = page.footnoteIds ?? [];
  if (reservedHeightPx <= 0 || noteIds.length === 0) {
    return;
  }
  const bodies = noteIds.map((noteId) => ({
    noteId,
    content: contentById?.get(noteId)
  }));
  const missing = bodies.flatMap(({ noteId, content }) => content === undefined ? [noteId] : []);
  if (missing.length > 0) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.footnoteContent,
      pageIndex: context.pageIndex,
      detail: `footnote bodies ${missing.join(", ")} were not supplied to the builder, so the band reserves their height and paints nothing`
    });
  }
  const noteWindowOf = (noteId) => page.footnoteWindows?.find((candidate) => candidate.noteId === noteId);
  const items = bodies.map(({ noteId, content }) => ({
    noteId,
    displayNumber: String(content?.displayNumber ?? noteId),
    ...content === undefined ? {} : {
      content: {
        blocks: content.blocks,
        measures: content.measures,
        height: content.height
      }
    }
  }));
  const contentHeightPx = page.size.h - page.margins.top - page.margins.bottom;
  const contentWidthPx = page.size.w - page.margins.left - page.margins.right;
  const separatorBand = footnoteSeparatorBandOf(page);
  const bandHeightPx = Math.max(reservedHeightPx, calculateFootnoteAreaRenderHeight(items, page.footnoteWindows, separatorBand));
  const areaTopPx = page.margins.top + Math.max(-page.margins.top, contentHeightPx - bandHeightPx);
  const primitives = [
    {
      kind: "rect",
      rect: {
        xPx: page.margins.left,
        yPx: areaTopPx + separatorBand.ruleTop,
        widthPx: contentWidthPx * footnoteAreaSeparatorWidthFraction(noteIds[0], page.footnoteWindows),
        heightPx: NOTE_SEPARATOR_RULE_THICKNESS
      },
      fill: DOC_CANVAS_TEXT
    }
  ];
  composer.push(primitives);
  for (const [index, { noteId, content }] of bodies.entries()) {
    if (content === undefined) {
      continue;
    }
    const offsetPx = calculateFootnoteAreaRenderHeight(items.slice(0, index), page.footnoteWindows, separatorBand);
    const story = { kind: "footnote", id: noteId };
    const noteWindow = noteWindowOf(noteId);
    composer.region({
      kind: HIT_REGION_KINDS.note,
      rect: {
        xPx: page.margins.left,
        yPx: areaTopPx + offsetPx,
        widthPx: contentWidthPx,
        heightPx: noteWindow ? noteWindow.to - noteWindow.from : content.height
      },
      model: { story }
    }, () => {
      const paintBlocks = (target, visibleBand) => {
        paintFootnoteBlocks({
          composer: target,
          blocks: content.blocks,
          measures: content.measures,
          xPx: page.margins.left,
          yPx: areaTopPx + offsetPx - (noteWindow?.from ?? 0),
          widthPx: contentWidthPx,
          context: {
            ...context,
            story,
            footnoteTextBand: visibleBand,
            inlinePictureViewport: {
              left: page.margins.left,
              right: page.size.w - page.margins.right
            }
          },
          label: `footnote ${content.displayNumber}`
        });
      };
      if (!noteWindow) {
        paintBlocks(composer);
        return;
      }
      const clipRect = {
        xPx: page.margins.left,
        yPx: areaTopPx + offsetPx,
        widthPx: contentWidthPx,
        heightPx: noteWindow.to - noteWindow.from
      };
      const clipped = createPageComposer();
      paintBlocks(clipped, context.splitFootnoteText === "visible" ? {
        top: clipRect.yPx,
        bottom: clipRect.yPx + clipRect.heightPx
      } : undefined);
      composer.push([
        {
          kind: "clipGroup",
          rect: clipRect,
          children: [...clipped.primitives()],
          regions: [...clipped.regions()]
        }
      ]);
    });
  }
};
export {
  paintColumnSeparators,
  paintFlowedNoteSeparators,
  paintFootnoteArea,
  paintPageBackground
};
