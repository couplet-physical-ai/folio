// src/docx/textBoxParser.ts
import { emuToPixels } from "../utils/units.js";
import {
  parseDrawingAnchor,
  WORDPROCESSING_DRAWING_NAMESPACE_URIS
} from "./drawingAnchor.js";
import {
  parseAnchorPosition,
  parseAnchorWrap,
  parseFill,
  parseInlineWrap,
  parseOutline,
  resolveColorValueToHex
} from "./drawingUtils.js";
import { parseNonVisualDrawingNames } from "./nonVisualDrawingProps.js";
import {
  findChildByLocalName,
  findChildByNamespaceUri,
  findChildrenByLocalName,
  findChildrenByNamespaceUri,
  findDeep,
  getAttribute,
  getChildElements,
  getLocalName,
  parseNumericAttribute,
  parseOnOffAttribute,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var DRAWINGML_MAIN_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://purl.oclc.org/ooxml/drawingml/main"
]);
var WORDPROCESSING_SHAPE_NAMESPACE_URIS = new Set([
  "http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
]);
var DEFAULT_MARGIN_EMU = 91440;
var parseTextBoxVerticalAlign = (value) => {
  switch (value) {
    case "t":
      return "top";
    case "ctr":
      return "middle";
    case "b":
      return "bottom";
    case "dist":
      return "distributed";
    case "just":
      return "justified";
    default:
      return;
  }
};
function parseBodyProperties(bodyPr) {
  if (!bodyPr) {
    return {};
  }
  const result = {};
  const textWrap = getAttribute(bodyPr, null, "wrap");
  if (textWrap === "none" || textWrap === "square") {
    result.textWrap = textWrap;
  }
  if (findChildByLocalName(bodyPr, "spAutoFit")) {
    result.autoFit = "shape";
  } else if (findChildByLocalName(bodyPr, "normAutofit")) {
    result.autoFit = "normal";
  } else if (findChildByLocalName(bodyPr, "noAutofit")) {
    result.autoFit = "none";
  }
  const verticalAlign = parseTextBoxVerticalAlign(getAttribute(bodyPr, null, "anchor"));
  if (verticalAlign) {
    result.verticalAlign = verticalAlign;
  }
  const fromWordArt = parseOnOffAttribute(bodyPr, null, "fromWordArt");
  const warp = findChildByNamespaceUri(bodyPr, DRAWINGML_MAIN_NAMESPACE_URIS, "prstTxWarp");
  if (fromWordArt !== undefined || warp) {
    const adjustments = warp ? findChildrenByNamespaceUri(findChildByNamespaceUri(warp, DRAWINGML_MAIN_NAMESPACE_URIS, "avLst"), DRAWINGML_MAIN_NAMESPACE_URIS, "gd").map((adjustment) => {
      const name = getAttribute(adjustment, null, "name");
      const formula = getAttribute(adjustment, null, "fmla");
      return name !== null && formula !== null ? { name, formula } : undefined;
    }).filter((adjustment) => adjustment !== undefined) : [];
    const preset = warp ? getAttribute(warp, null, "prst") : null;
    result.wordArt = {
      ...fromWordArt !== undefined ? { fromWordArt } : {},
      ...preset !== null ? { preset } : {},
      ...adjustments.length > 0 ? { adjustments } : {}
    };
  }
  const lIns = parseNumericAttribute(bodyPr, null, "lIns");
  const rIns = parseNumericAttribute(bodyPr, null, "rIns");
  const tIns = parseNumericAttribute(bodyPr, null, "tIns");
  const bIns = parseNumericAttribute(bodyPr, null, "bIns");
  if (lIns !== undefined || rIns !== undefined || tIns !== undefined || bIns !== undefined) {
    result.margins = {
      ...lIns !== undefined ? { left: lIns } : {},
      ...rIns !== undefined ? { right: rIns } : {},
      ...tIns !== undefined ? { top: tIns } : {},
      ...bIns !== undefined ? { bottom: bIns } : {}
    };
  }
  return result;
}
function extractTextBoxContentElements(txbxContent) {
  if (!txbxContent) {
    return { paragraphElements: [], tableElements: [] };
  }
  const paragraphElements = findChildrenByLocalName(txbxContent, "p");
  const tableElements = findChildrenByLocalName(txbxContent, "tbl");
  return { paragraphElements, tableElements };
}
var findDrawingContainer = (drawingEl) => findChildByNamespaceUri(drawingEl, WORDPROCESSING_DRAWING_NAMESPACE_URIS, "inline") ?? findChildByNamespaceUri(drawingEl, WORDPROCESSING_DRAWING_NAMESPACE_URIS, "anchor");
function isTextBoxDrawing(drawingEl) {
  const container = findDrawingContainer(drawingEl);
  if (!container) {
    return false;
  }
  const graphic = findChildByNamespaceUri(container, DRAWINGML_MAIN_NAMESPACE_URIS, "graphic");
  if (!graphic) {
    return false;
  }
  const graphicData = findChildByNamespaceUri(graphic, DRAWINGML_MAIN_NAMESPACE_URIS, "graphicData");
  if (!graphicData) {
    return false;
  }
  const wsp = findChildByNamespaceUri(graphicData, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "wsp");
  if (!wsp) {
    return false;
  }
  const txbx = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "txbx");
  return txbx !== null;
}
function isShapeTextBox(wsp) {
  const txbx = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "txbx");
  return txbx !== null;
}
function parseTextBox(drawingEl, context) {
  const container = findDrawingContainer(drawingEl);
  if (!container) {
    return null;
  }
  const isAnchor = getLocalName(container.name) === "anchor";
  const graphic = findChildByNamespaceUri(container, DRAWINGML_MAIN_NAMESPACE_URIS, "graphic");
  if (!graphic) {
    return null;
  }
  const graphicData = findChildByNamespaceUri(graphic, DRAWINGML_MAIN_NAMESPACE_URIS, "graphicData");
  if (!graphicData) {
    return null;
  }
  const wsp = findChildByNamespaceUri(graphicData, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "wsp");
  if (!wsp) {
    return null;
  }
  const txbx = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "txbx");
  if (!txbx) {
    return null;
  }
  const spPr = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "spPr");
  const bodyPr = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "bodyPr");
  const extent = findChildByNamespaceUri(container, WORDPROCESSING_DRAWING_NAMESPACE_URIS, "extent");
  const cx = parseNumericAttribute(extent, null, "cx") ?? 0;
  const cy = parseNumericAttribute(extent, null, "cy") ?? 0;
  const size = { width: cx, height: cy };
  const docPr = findChildByNamespaceUri(container, WORDPROCESSING_DRAWING_NAMESPACE_URIS, "docPr");
  const id = docPr ? getAttribute(docPr, null, "id") ?? undefined : undefined;
  const names = parseNonVisualDrawingNames(docPr);
  const fill = parseFill(spPr ?? null);
  const outline = parseOutline(spPr ?? null, context);
  const bodyProps = parseBodyProperties(bodyPr ?? null);
  const textBox = {
    type: "textBox",
    size,
    content: [],
    ...names
  };
  if (id) {
    textBox.id = id;
  }
  if (fill) {
    textBox.fill = fill;
  }
  if (outline) {
    textBox.outline = outline;
  }
  if (bodyProps.margins) {
    textBox.margins = bodyProps.margins;
  }
  if (bodyProps.autoFit) {
    textBox.autoFit = bodyProps.autoFit;
  }
  if (bodyProps.textWrap) {
    textBox.textWrap = bodyProps.textWrap;
  }
  if (bodyProps.verticalAlign) {
    textBox.verticalAlign = bodyProps.verticalAlign;
  }
  if (bodyProps.wordArt) {
    textBox.wordArt = bodyProps.wordArt;
  }
  if (isAnchor) {
    const position = parseAnchorPosition(container);
    if (position) {
      textBox.position = position;
    }
    const wrap = parseAnchorWrap(container);
    if (wrap) {
      textBox.wrap = wrap;
    }
    const anchor = parseDrawingAnchor(container);
    if (anchor) {
      textBox.anchor = anchor;
    }
  } else {
    textBox.wrap = parseInlineWrap(container);
  }
  return textBox;
}
function getTextBoxContentElement(wsp) {
  const txbx = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "txbx");
  if (!txbx) {
    return null;
  }
  return findChildByNamespaceUri(txbx, WORDPROCESSINGML_NAMESPACE_URIS, "txbxContent");
}
function parseTextBoxFromShape(wsp, size, position, wrap) {
  const txbx = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "txbx");
  if (!txbx) {
    return null;
  }
  const spPr = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "spPr");
  const bodyPr = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "bodyPr");
  const cNvPr = findChildByNamespaceUri(wsp, WORDPROCESSING_SHAPE_NAMESPACE_URIS, "cNvPr");
  const id = cNvPr ? getAttribute(cNvPr, null, "id") ?? undefined : undefined;
  const names = parseNonVisualDrawingNames(cNvPr);
  const fill = parseFill(spPr ?? null);
  const outline = parseOutline(spPr ?? null);
  const bodyProps = parseBodyProperties(bodyPr ?? null);
  const textBox = {
    type: "textBox",
    size,
    content: [],
    ...names
  };
  if (id) {
    textBox.id = id;
  }
  if (fill) {
    textBox.fill = fill;
  }
  if (outline) {
    textBox.outline = outline;
  }
  if (bodyProps.margins) {
    textBox.margins = bodyProps.margins;
  }
  if (bodyProps.autoFit) {
    textBox.autoFit = bodyProps.autoFit;
  }
  if (bodyProps.textWrap) {
    textBox.textWrap = bodyProps.textWrap;
  }
  if (bodyProps.verticalAlign) {
    textBox.verticalAlign = bodyProps.verticalAlign;
  }
  if (position) {
    textBox.position = position;
  }
  if (wrap) {
    textBox.wrap = wrap;
  }
  return textBox;
}
function getTextBoxWidthPx(textBox) {
  return emuToPixels(textBox.size.width);
}
function getTextBoxHeightPx(textBox) {
  return emuToPixels(textBox.size.height);
}
function getTextBoxDimensionsPx(textBox) {
  return {
    width: emuToPixels(textBox.size.width),
    height: emuToPixels(textBox.size.height)
  };
}
function getTextBoxMarginsPx(textBox) {
  const margins = textBox.margins;
  return {
    top: emuToPixels(margins?.top ?? DEFAULT_MARGIN_EMU),
    bottom: emuToPixels(margins?.bottom ?? DEFAULT_MARGIN_EMU),
    left: emuToPixels(margins?.left ?? DEFAULT_MARGIN_EMU),
    right: emuToPixels(margins?.right ?? DEFAULT_MARGIN_EMU)
  };
}
function isFloatingTextBox(textBox) {
  return textBox.position !== undefined || textBox.wrap !== undefined;
}
function hasTextBoxFill(textBox) {
  return textBox.fill !== undefined && textBox.fill.type !== "none";
}
function hasTextBoxOutline(textBox) {
  return textBox.outline !== undefined;
}
function hasTextBoxContent(textBox) {
  return textBox.content.length > 0;
}
function resolveTextBoxFillColor(textBox) {
  if (!textBox.fill || textBox.fill.type !== "solid") {
    return;
  }
  return resolveColorValueToHex(textBox.fill.color);
}
function resolveTextBoxOutlineColor(textBox) {
  if (!textBox.outline?.color) {
    return;
  }
  return resolveColorValueToHex(textBox.outline.color);
}
function getTextBoxOutlineWidthPx(textBox) {
  if (!textBox.outline?.width) {
    return 0;
  }
  return emuToPixels(textBox.outline.width);
}
var scanRunForTextBoxDrawings = ({
  xmlRun,
  claimedByRunParser
}) => {
  const textBoxDrawings = [];
  const vmlTextBoxes = [];
  let hasNonTextBoxContent = false;
  const visitDrawing = (drawingEl, alternateContent) => {
    if (isTextBoxDrawing(drawingEl)) {
      textBoxDrawings.push({
        drawing: drawingEl,
        ...alternateContent === undefined ? {} : { alternateContent }
      });
      return;
    }
    hasNonTextBoxContent = true;
  };
  for (const el of getChildElements(xmlRun)) {
    const name = getLocalName(el.name ?? "");
    if (name === "rPr") {
      continue;
    }
    if (name === "drawing") {
      visitDrawing(el);
      continue;
    }
    if (name === "pict") {
      if (findDeep(el, "v", "textbox") && !claimedByRunParser(el)) {
        vmlTextBoxes.push(el);
      } else {
        hasNonTextBoxContent = true;
      }
      continue;
    }
    if (name === "AlternateContent") {
      const branches = getChildElements(el);
      const choice = branches.find((branch) => getLocalName(branch.name ?? "") === "Choice");
      const fallback = branches.find((branch) => getLocalName(branch.name ?? "") === "Fallback");
      const tryBranch = (branch) => {
        if (!branch) {
          return false;
        }
        let found = false;
        for (const innerEl of getChildElements(branch)) {
          if (getLocalName(innerEl.name ?? "") === "drawing") {
            visitDrawing(innerEl, { element: el, branch });
            found = true;
          }
        }
        return found;
      };
      let foundInBranch = tryBranch(choice);
      if (!foundInBranch) {
        foundInBranch = tryBranch(fallback);
      }
      if (!foundInBranch) {
        hasNonTextBoxContent = true;
      }
      continue;
    }
    hasNonTextBoxContent = true;
  }
  return { textBoxDrawings, vmlTextBoxes, hasNonTextBoxContent };
};
export {
  extractTextBoxContentElements,
  getTextBoxContentElement,
  getTextBoxDimensionsPx,
  getTextBoxHeightPx,
  getTextBoxMarginsPx,
  getTextBoxOutlineWidthPx,
  getTextBoxWidthPx,
  hasTextBoxContent,
  hasTextBoxFill,
  hasTextBoxOutline,
  isFloatingTextBox,
  isShapeTextBox,
  isTextBoxDrawing,
  parseTextBox,
  parseTextBoxFromShape,
  resolveTextBoxFillColor,
  resolveTextBoxOutlineColor,
  scanRunForTextBoxDrawings
};
