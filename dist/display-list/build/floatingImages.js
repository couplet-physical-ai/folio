// src/display-list/build/floatingImages.ts
import { isFloatingImageRun } from "../../layout-engine/types.js";
import {
  resolveAnchoredImagePosition
} from "../../layout-painter/anchoredImagePosition.js";
import { HIT_REGION_KINDS } from "../primitives.js";
import { paintImage } from "./imagePrimitives.js";
import { blockRegion } from "./regions.js";
import { unsupportedRunItem } from "./unsupported.js";
var pageGeometryOf = (page) => ({
  pageWidth: page.size.w,
  pageHeight: page.size.h,
  marginLeft: page.margins.left,
  marginTop: page.margins.top,
  marginRight: page.margins.right,
  marginBottom: page.margins.bottom,
  ...page.authoredMargins === undefined ? {} : { authoredMargins: page.authoredMargins },
  contentWidth: page.size.w - page.margins.left - page.margins.right,
  contentHeight: page.size.h - page.margins.top - page.margins.bottom
});
var collectFloatingImages = ({
  block,
  fragmentYPx,
  geometry,
  context,
  placed
}) => {
  const placements = [];
  for (const run of block.runs) {
    if (run.kind !== "image" || !isFloatingImageRun(run) || placed.has(run)) {
      continue;
    }
    placed.add(run);
    const anchor = resolveAnchoredImagePosition(run, fragmentYPx - geometry.marginTop, geometry);
    const fragment = {
      blockId: block.id,
      x: geometry.marginLeft + anchor.x,
      y: geometry.marginTop + anchor.y,
      width: run.width,
      height: run.height,
      ...run.pmStart === undefined ? {} : { pmStart: run.pmStart },
      ...run.pmEnd === undefined ? {} : { pmEnd: run.pmEnd }
    };
    placements.push({
      run,
      behindDoc: run.wrapType === "behind",
      region: blockRegion({ fragment, kind: HIT_REGION_KINDS.image, context }),
      primitives: paintImage({
        source: run,
        rect: {
          xPx: fragment.x,
          yPx: fragment.y,
          widthPx: fragment.width,
          heightPx: fragment.height
        },
        context,
        label: "floating image",
        item: unsupportedRunItem(context, block, run)
      })
    });
  }
  return placements;
};
export {
  collectFloatingImages,
  pageGeometryOf
};
