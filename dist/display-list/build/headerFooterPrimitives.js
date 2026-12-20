// src/display-list/build/headerFooterPrimitives.ts
import { HIT_REGION_KINDS } from "../primitives.js";
import {
  paintHeaderFooterBehindContent,
  paintHeaderFooterBlocks
} from "./storyPrimitives.js";
var DEFAULT_DISTANCE_PX = 48;
var placeStory = (page, { section, content, distancePx }, context) => {
  const distance = distancePx ?? (section === "header" ? page.margins.header : page.margins.footer) ?? DEFAULT_DISTANCE_PX;
  const story = { kind: section, rId: content.rId ?? null };
  return {
    section,
    content,
    story,
    xPx: page.margins.left,
    yPx: section === "header" ? distance : page.size.h - distance - content.height,
    widthPx: page.size.w - page.margins.left - page.margins.right,
    context: {
      ...context,
      story,
      inlinePictureViewport: { left: 0, right: page.size.w }
    },
    label: content.rId === undefined ? section : `${section} ${content.rId}`
  };
};
var paintHeaderFooterLayer = ({
  composer,
  page,
  stories,
  context
}) => {
  const placed = stories.filter(({ content }) => content.blocks.length > 0).map((story) => placeStory(page, story, context));
  for (const story of placed) {
    paintHeaderFooterBehindContent({
      composer,
      blocks: story.content.blocks,
      measures: story.content.measures,
      xPx: story.xPx,
      yPx: story.yPx,
      widthPx: story.widthPx,
      page,
      context: story.context,
      label: story.label
    });
  }
  for (const story of placed) {
    composer.region({
      kind: story.section === "header" ? HIT_REGION_KINDS.headerSlot : HIT_REGION_KINDS.footerSlot,
      rect: {
        xPx: story.xPx,
        yPx: story.yPx,
        widthPx: story.widthPx,
        heightPx: story.content.height
      },
      model: { story: story.story }
    }, () => {
      paintHeaderFooterBlocks({
        composer,
        blocks: story.content.blocks,
        measures: story.content.measures,
        xPx: story.xPx,
        yPx: story.yPx,
        widthPx: story.widthPx,
        page,
        context: story.context,
        label: story.label
      });
    });
  }
};
export {
  paintHeaderFooterLayer
};
