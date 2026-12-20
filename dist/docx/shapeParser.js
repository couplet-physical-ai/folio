// src/docx/shapeParser.ts
import { parseDrawingAnchor } from "./drawingAnchor.js";
import {
  parseAnchorPosition,
  parseAnchorWrap,
  parseFill,
  parseInlineWrap,
  parseOutline
} from "./drawingUtils.js";
import { parseNonVisualDrawingNames } from "./nonVisualDrawingProps.js";
import { narrowEnum, ShapeTypeSchema } from "./parserEnums.js";
import {
  findAllDeep,
  findChildByLocalName,
  findChildren,
  getAttribute,
  getChildElements,
  parseNumericAttribute,
  parseOnOffAttribute
} from "./xmlParser.js";
function rotToDegrees(rot) {
  if (rot === null || rot === undefined) {
    return;
  }
  const val = Number.parseInt(rot, 10);
  return Number.isNaN(val) ? undefined : val / 60000;
}
function parseShapeFill(spPr) {
  return parseFill(spPr);
}
function parseTransform(xfrm) {
  if (!xfrm) {
    return { size: { width: 0, height: 0 } };
  }
  const ext = findChildByLocalName(xfrm, "ext");
  const cx = parseNumericAttribute(ext, null, "cx") ?? 0;
  const cy = parseNumericAttribute(ext, null, "cy") ?? 0;
  const size = { width: cx, height: cy };
  const rotation = rotToDegrees(getAttribute(xfrm, null, "rot"));
  const flipH = parseOnOffAttribute(xfrm, null, "flipH");
  const flipV = parseOnOffAttribute(xfrm, null, "flipV");
  if (rotation === undefined && flipH === undefined && flipV === undefined) {
    return { size };
  }
  const transform = {};
  if (rotation !== undefined) {
    transform.rotation = rotation;
  }
  if (flipH !== undefined) {
    transform.flipH = flipH;
  }
  if (flipV !== undefined) {
    transform.flipV = flipV;
  }
  return { size, transform };
}
function parseShapeType(spPr) {
  if (!spPr) {
    return "rect";
  }
  const prstGeom = findChildByLocalName(spPr, "prstGeom");
  if (prstGeom) {
    const prst = getAttribute(prstGeom, null, "prst");
    const narrowed = narrowEnum(prst, ShapeTypeSchema);
    if (narrowed) {
      return narrowed;
    }
  }
  return "rect";
}
function hasUnsupportedGeometry(spPr) {
  if (!spPr) {
    return false;
  }
  const prstGeom = findChildByLocalName(spPr, "prstGeom");
  if (!prstGeom) {
    return findChildByLocalName(spPr, "custGeom") !== null;
  }
  const avLst = findChildByLocalName(prstGeom, "avLst");
  const prst = getAttribute(prstGeom, null, "prst");
  if (narrowEnum(prst, ShapeTypeSchema) === undefined) {
    return true;
  }
  const adjustmentChildren = avLst ? getChildElements(avLst) : [];
  if (adjustmentChildren.length === 0) {
    return false;
  }
  const adjustments = findChildren(avLst, "a", "gd");
  const adjustmentNames = new Set(adjustments.map((adjustment) => getAttribute(adjustment, null, "name")));
  return !(prst === "rightBrace" && adjustments.length === 2 && adjustmentChildren.length === adjustments.length && adjustmentNames.size === 2 && adjustmentNames.has("adj1") && adjustmentNames.has("adj2") && adjustments.every((adjustment) => /^val\s+-?\d+$/u.test(getAttribute(adjustment, null, "fmla") ?? "")));
}
function parseGeometryAdjustments(spPr) {
  const prstGeom = spPr ? findChildByLocalName(spPr, "prstGeom") : null;
  const avLst = prstGeom ? findChildByLocalName(prstGeom, "avLst") : null;
  if (!avLst) {
    return;
  }
  const adjustments = [];
  for (const adjustment of findChildren(avLst, "a", "gd")) {
    const name = getAttribute(adjustment, null, "name");
    const formula = getAttribute(adjustment, null, "fmla");
    if (name !== null && formula !== null) {
      adjustments.push({ name, formula });
    }
  }
  return adjustments.length === 0 ? undefined : adjustments;
}
function hasUnsupportedRgbColorModifiers(spPr) {
  for (const color of findAllDeep(spPr, "a", "srgbClr")) {
    if (color.elements?.some((child) => child.type === "element")) {
      return true;
    }
  }
  return false;
}
function hasUnmodeledFill(spPr) {
  return findChildByLocalName(spPr, "pattFill") !== null || findChildByLocalName(spPr, "blipFill") !== null || findChildByLocalName(spPr, "grpFill") !== null;
}
var UNMODELED_EFFECT_ELEMENTS = [
  "effectLst",
  "effectDag",
  "scene3d",
  "sp3d"
];
function hasUnmodeledEffects(spPr) {
  return UNMODELED_EFFECT_ELEMENTS.some((localName) => {
    const element = findChildByLocalName(spPr, localName);
    if (!element) {
      return false;
    }
    return getChildElements(element).length > 0 || Object.keys(element.attributes ?? {}).length > 0;
  });
}
function colorNeedsRawPreservation(color) {
  return color !== undefined && color.rgb === undefined;
}
function fillNeedsRawPreservation(fill) {
  if (!fill) {
    return false;
  }
  if (fill.type === "solid") {
    return false;
  }
  if (fill.type === "gradient") {
    return fill.gradient?.stops.some((stop) => colorNeedsRawPreservation(stop.color)) ?? false;
  }
  return false;
}
var shapeNeedsRawPreservation = (spPr) => hasUnsupportedGeometry(spPr) || hasUnsupportedRgbColorModifiers(spPr) || hasUnmodeledFill(spPr) || hasUnmodeledEffects(spPr) || fillNeedsRawPreservation(parseShapeFill(spPr));
function parseShape(node) {
  const cNvPr = findChildByLocalName(node, "cNvPr");
  const spPr = findChildByLocalName(node, "spPr");
  const shapeType = parseShapeType(spPr);
  const xfrm = findChildByLocalName(spPr, "xfrm");
  const { size, transform } = parseTransform(xfrm);
  const fill = parseShapeFill(spPr);
  const outline = parseOutline(spPr);
  const id = cNvPr ? getAttribute(cNvPr, null, "id") ?? undefined : undefined;
  const names = parseNonVisualDrawingNames(cNvPr);
  const shape = {
    type: "shape",
    shapeType,
    size,
    ...names,
    ...Object.keys(names).length > 0 ? { shapeNames: names } : {}
  };
  const geometryAdjustments = parseGeometryAdjustments(spPr);
  if (geometryAdjustments !== undefined) {
    shape.geometryAdjustments = geometryAdjustments;
  }
  if (id !== undefined) {
    shape.id = id;
  }
  if (fill !== undefined) {
    shape.fill = fill;
  }
  if (outline !== undefined) {
    shape.outline = outline;
  }
  if (transform !== undefined) {
    shape.transform = transform;
  }
  return shape;
}
function parseShapeFromDrawing(drawingEl) {
  const inline = findChildByLocalName(drawingEl, "inline");
  const anchor = findChildByLocalName(drawingEl, "anchor");
  const container = inline ?? anchor;
  if (!container) {
    return null;
  }
  const graphic = findChildByLocalName(container, "graphic");
  if (!graphic) {
    return null;
  }
  const graphicData = findChildByLocalName(graphic, "graphicData");
  if (!graphicData) {
    return null;
  }
  const wsp = findChildByLocalName(graphicData, "wsp");
  if (!wsp) {
    return null;
  }
  if (findChildByLocalName(wsp, "txbx") !== null) {
    return null;
  }
  const spPr = findChildByLocalName(wsp, "spPr");
  if (shapeNeedsRawPreservation(spPr)) {
    return null;
  }
  const shape = parseShape(wsp);
  const extent = findChildByLocalName(container, "extent");
  if (extent) {
    const outerWidth = parseNumericAttribute(extent, null, "cx");
    const outerHeight = parseNumericAttribute(extent, null, "cy");
    const cx = outerWidth !== undefined && (outerWidth > 0 || shape.size.width === 0) ? outerWidth : shape.size.width;
    const cy = outerHeight !== undefined && (outerHeight > 0 || shape.size.height === 0) ? outerHeight : shape.size.height;
    shape.size = { width: cx, height: cy };
  }
  const isAnchor = container === anchor;
  if (isAnchor) {
    const position = parseAnchorPosition(container);
    if (position) {
      shape.position = position;
    }
    const wrap = parseAnchorWrap(container);
    if (wrap) {
      shape.wrap = wrap;
    }
    const drawingAnchor = parseDrawingAnchor(container);
    if (drawingAnchor) {
      shape.anchor = drawingAnchor;
    }
  } else {
    shape.wrap = parseInlineWrap(container);
  }
  const docPr = findChildByLocalName(container, "docPr");
  if (docPr) {
    const id = getAttribute(docPr, null, "id");
    if (id !== null) {
      shape.id = id;
    }
    const names = parseNonVisualDrawingNames(docPr);
    if (names.name !== undefined) {
      shape.name = names.name;
    }
    if (names.alt !== undefined) {
      shape.alt = names.alt;
    }
    if (names.title !== undefined) {
      shape.title = names.title;
    }
  }
  return shape;
}
function shouldPreserveRawShapeDrawing(drawingEl) {
  const inline = findChildByLocalName(drawingEl, "inline");
  const anchor = findChildByLocalName(drawingEl, "anchor");
  const container = inline ?? anchor;
  if (!container) {
    return false;
  }
  const graphic = findChildByLocalName(container, "graphic");
  const graphicData = graphic ? findChildByLocalName(graphic, "graphicData") : null;
  const wsp = graphicData ? findChildByLocalName(graphicData, "wsp") : null;
  if (!wsp || findChildByLocalName(wsp, "txbx") !== null) {
    return false;
  }
  return shapeNeedsRawPreservation(findChildByLocalName(wsp, "spPr"));
}
export {
  parseShape,
  parseShapeFromDrawing,
  shouldPreserveRawShapeDrawing
};
