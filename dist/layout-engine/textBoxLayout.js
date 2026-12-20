// src/layout-engine/textBoxLayout.ts
import { emuToPixels } from "../utils/units.js";
import { readTextBoxAnchorBlockId } from "./measure/textBoxAnchor.js";
import {
  bandFragmentX,
  bandTopContentY,
  isPageFrameRelativeAnchor
} from "./textBoxFlow.js";
import { floatingTextBoxReservesBand } from "./types.js";
function layoutTextBox(block, measure, {
  paginator,
  sectionMarginTop,
  sectionPageHeight,
  sectionMarginBottom
}) {
  if (isPagePinnedBandTextBox(block)) {
    const state = paginator.getCurrentState();
    const bandTop = bandTopContentY(block.position?.vertical, {
      pageHeight: sectionPageHeight,
      marginTop: sectionMarginTop,
      marginBottom: sectionMarginBottom,
      boxHeight: measure.height
    });
    const x = bandFragmentX(block.position?.horizontal, {
      pageWidth: state.page.size.w,
      marginLeft: state.page.margins.left,
      marginRight: state.page.margins.right,
      activeColumnLeft: paginator.getColumnX(state.columnIndex),
      activeColumnWidth: paginator.columnWidth,
      boxWidth: measure.width
    });
    const fragment = {
      kind: "textBox",
      blockId: block.id,
      x,
      y: block.position?.vertical?.relativeTo === "page" ? sectionMarginTop + bandTop : state.topMargin + bandTop,
      width: measure.width,
      height: measure.height,
      isPositioned: true,
      ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
      ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {}
    };
    paginator.addUnflowedFragment(fragment);
    return;
  }
  if (block.position !== undefined) {
    const state = paginator.getCurrentState();
    const x = bandFragmentX(block.position.horizontal, {
      pageWidth: state.page.size.w,
      marginLeft: state.page.margins.left,
      marginRight: state.page.margins.right,
      activeColumnLeft: paginator.getColumnX(state.columnIndex),
      activeColumnWidth: paginator.columnWidth,
      boxWidth: measure.width
    });
    const vertical = block.position.vertical;
    const anchorBlockId = readTextBoxAnchorBlockId(block);
    const anchorParagraph = vertical?.relativeTo === "paragraph" && anchorBlockId !== undefined ? state.page.fragments.find((fragment) => fragment.kind === "paragraph" && fragment.blockId === anchorBlockId) : undefined;
    const bandGeometry = {
      pageHeight: sectionPageHeight,
      marginTop: sectionMarginTop,
      marginBottom: sectionMarginBottom,
      boxHeight: measure.height
    };
    let y;
    if (vertical?.relativeTo === "page") {
      y = sectionMarginTop + bandTopContentY(vertical, bandGeometry);
    } else if (isPageFrameRelativeAnchor(vertical?.relativeTo)) {
      y = state.topMargin + bandTopContentY(vertical, {
        pageHeight: sectionPageHeight,
        marginTop: sectionMarginTop,
        marginBottom: sectionMarginBottom,
        boxHeight: measure.height
      });
    } else {
      y = (anchorParagraph?.y ?? state.cursorY) + emuToPixels(vertical?.posOffset ?? 0);
    }
    const fragment = {
      kind: "textBox",
      blockId: block.id,
      x,
      y,
      width: measure.width,
      height: measure.height,
      isPositioned: true,
      ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
      ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {}
    };
    paginator.addUnflowedFragment(fragment);
    return;
  }
  const effect = block.effectExtent;
  const occupiedHeight = measure.height + (effect?.top ?? 0) + (effect?.bottom ?? 0);
  const occupiedWidth = measure.width + (effect?.left ?? 0) + (effect?.right ?? 0);
  const host = block.hostParagraph;
  const fragment = {
    kind: "textBox",
    blockId: block.id,
    x: 0,
    y: 0,
    width: measure.width,
    height: measure.height,
    ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
    ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {}
  };
  const result = paginator.addFragment(fragment, occupiedHeight, host?.spacing?.before ?? 0, host?.spacing?.after ?? 0);
  fragment.x = result.x + hostParagraphLineOffset(host, paginator.columnWidth, occupiedWidth) + (effect?.left ?? 0);
  fragment.y = result.y + (effect?.top ?? 0);
}
function hostParagraphLineOffset(host, columnWidth, width) {
  if (!host) {
    return 0;
  }
  const indent = host.indent;
  const start = (indent?.left ?? 0) + (indent?.firstLine ?? 0) - (indent?.hanging ?? 0);
  const slack = Math.max(0, columnWidth - start - (indent?.right ?? 0) - width);
  switch (host.alignment) {
    case "center":
      return start + slack / 2;
    case "right":
      return start + slack;
    case "left":
    case "justify":
    case undefined:
      return start;
    default:
      host.alignment;
      return start;
  }
}
function isPagePinnedBandTextBox(block) {
  if (!floatingTextBoxReservesBand(block)) {
    return false;
  }
  return isPageFrameRelativeAnchor(block.position?.vertical?.relativeTo);
}
export {
  layoutTextBox
};
