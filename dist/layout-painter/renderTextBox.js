// src/layout-painter/renderTextBox.ts
import { panic } from "better-result";
import {
  nestedTableMeasure
} from "../layout-engine/measure/tableFragmentRows.js";
import { layoutTextBoxContent } from "../layout-engine/measure/textBoxParagraphLayout.js";
import { DEFAULT_TEXTBOX_MARGINS } from "../layout-engine/types.js";
import { presetDashForOutlineAttr } from "../types/documentEnumValues.js";
import { cssBorderStyleForDash } from "../utils/borderCss.js";
import { writePaintedRange } from "../utils/paintedPositions.js";
import {
  getAutomaticTextColorForBackground,
  setAuthoredBackgroundColor,
  setAuthoredTextColor
} from "./documentColors.js";
import { renderParagraphFragment } from "./renderParagraph.js";
var TEXTBOX_CLASS_NAMES = {
  textBox: "layout-textbox"
};
var HEX_STOP_COLOR_RE = /^#?([0-9a-f]{6})$/iu;
function textBoxFillBackdrop(block) {
  if (block.fillColor) {
    return block.fillColor;
  }
  const stops = block.fillGradient?.stops;
  if (!stops || stops.length === 0) {
    return;
  }
  let red = 0;
  let green = 0;
  let blue = 0;
  for (const stop of stops) {
    const hex = HEX_STOP_COLOR_RE.exec(stop.color.trim())?.[1];
    if (hex === undefined) {
      return;
    }
    red += Number.parseInt(hex.slice(0, 2), 16);
    green += Number.parseInt(hex.slice(2, 4), 16);
    blue += Number.parseInt(hex.slice(4, 6), 16);
  }
  const channel = (sum) => Math.round(sum / stops.length).toString(16).padStart(2, "0");
  return `#${channel(red)}${channel(green)}${channel(blue)}`.toUpperCase();
}
function cssLinearGradientAngle(fill, width, height) {
  const radians = fill.angle * Math.PI / 180;
  const along = fill.scaled && width > 0 && height > 0 ? Math.atan2(width * Math.sin(radians), height * Math.cos(radians)) : radians;
  const degrees = 90 + along * 180 / Math.PI;
  return (degrees % 360 + 360) % 360;
}
var formatCssNumber = (value) => String(Math.round(value * 1000) / 1000);
function paintGradientFill(style, fill, width, height) {
  const [first] = fill.stops;
  if (first === undefined) {
    return;
  }
  if (fill.stops.length === 1) {
    setAuthoredBackgroundColor(style, first.color);
    return;
  }
  const angle = formatCssNumber(cssLinearGradientAngle(fill, width, height));
  const stops = fill.stops.map((stop) => `${stop.color} ${formatCssNumber(stop.offset * 100)}%`).join(", ");
  style.backgroundImage = `linear-gradient(${angle}deg, ${stops})`;
}
function renderTextBoxFragment(fragment, block, measure, context, options = {}) {
  const doc = options.document ?? document;
  const containerEl = doc.createElement("div");
  containerEl.className = TEXTBOX_CLASS_NAMES.textBox;
  containerEl.style.position = "absolute";
  containerEl.style.width = `${fragment.width}px`;
  containerEl.style.height = `${fragment.height}px`;
  containerEl.style.overflow = block.textWrap === "none" ? "visible" : "hidden";
  containerEl.style.boxSizing = "border-box";
  if (block.fillColor) {
    setAuthoredBackgroundColor(containerEl.style, block.fillColor);
  } else if (block.fillGradient) {
    paintGradientFill(containerEl.style, block.fillGradient, fragment.width, fragment.height);
  }
  const automaticTextColor = getAutomaticTextColorForBackground(textBoxFillBackdrop(block));
  if (automaticTextColor) {
    setAuthoredTextColor(containerEl.style, automaticTextColor);
  }
  const outlineDash = presetDashForOutlineAttr(block.outlineStyle) ?? "solid";
  if (block.outlineWidth && block.outlineWidth > 0 && outlineDash !== "none") {
    const color = block.outlineColor || "#000000";
    containerEl.style.border = `${block.outlineWidth}px ${cssBorderStyleForDash(outlineDash)} ${color}`;
  }
  const margins = block.margins ?? DEFAULT_TEXTBOX_MARGINS;
  containerEl.style.padding = `${margins.top}px ${margins.right}px ${margins.bottom}px ${margins.left}px`;
  if (block.verticalAlign === "middle" || block.verticalAlign === "bottom") {
    containerEl.style.display = "flex";
    containerEl.style.flexDirection = "column";
    containerEl.style.justifyContent = block.verticalAlign === "middle" ? "center" : "flex-end";
  }
  containerEl.dataset["blockId"] = String(fragment.blockId);
  writePaintedRange(containerEl, fragment.pmStart, fragment.pmEnd);
  const innerWidth = fragment.width - margins.left - margins.right;
  const contentLayout = layoutTextBoxContent(block.content, measure.innerMeasures);
  for (let i = 0;i < block.content.length; i++) {
    const contentBlock = block.content[i];
    const contentMeasure = measure.innerMeasures[i];
    const placement = contentLayout.placements[i];
    if (!contentBlock || !contentMeasure || !placement) {
      continue;
    }
    if (contentBlock.kind === "table" && contentMeasure.kind === "table") {
      if (!options.renderTable) {
        panic("renderTextBoxFragment: a nested table renderer is required for table content");
      }
      const tableEl = options.renderTable(contentBlock, nestedTableMeasure({
        block: contentBlock,
        measure: contentMeasure,
        opening: undefined
      }), context, doc, innerWidth);
      tableEl.style.marginTop = `${placement.leadingSpacing}px`;
      containerEl.append(tableEl);
      continue;
    }
    if (contentBlock.kind !== "paragraph" || contentMeasure.kind !== "paragraph") {
      continue;
    }
    const paraFragment = {
      kind: "paragraph",
      blockId: contentBlock.id,
      x: 0,
      y: 0,
      width: innerWidth,
      height: placement.contentHeight,
      ...contentBlock.pmStart !== undefined ? { pmStart: contentBlock.pmStart } : {},
      ...contentBlock.pmEnd !== undefined ? { pmEnd: contentBlock.pmEnd } : {},
      fromLine: 0,
      toLine: contentMeasure.lines.length
    };
    const previousBlock = block.content[i - 1];
    const nextBlock = block.content[i + 1];
    const nextPlacement = contentLayout.placements[i + 1];
    const prevParagraph = previousBlock?.kind === "paragraph" ? { block: previousBlock, gapPx: placement.leadingSpacing } : undefined;
    const nextParagraph = nextBlock?.kind === "paragraph" ? {
      block: nextBlock,
      ...nextPlacement !== undefined ? { gapPx: nextPlacement.leadingSpacing } : {}
    } : undefined;
    const paraEl = renderParagraphFragment(paraFragment, contentBlock, contentMeasure, {
      ...context,
      inlinePictureSizing: "textColumnFit",
      inlinePictureViewport: { left: 0, right: innerWidth },
      inlinePictureOriginX: 0
    }, {
      document: doc,
      ...prevParagraph !== undefined ? { prevParagraph } : {},
      ...nextParagraph !== undefined ? { nextParagraph } : {}
    });
    paraEl.style.position = "relative";
    paraEl.style.left = "0";
    paraEl.style.top = "0";
    paraEl.style.height = `${placement.contentHeight}px`;
    paraEl.style.marginTop = `${placement.leadingSpacing}px`;
    containerEl.append(paraEl);
  }
  return containerEl;
}
export {
  TEXTBOX_CLASS_NAMES,
  cssLinearGradientAngle,
  renderTextBoxFragment
};
