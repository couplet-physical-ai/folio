// src/docx/serializer/runSerializer.ts
import { panic } from "better-result";
import {
  escapeXmlAttribute,
  escapeXmlText,
  isValidOoxmlNumericId,
  requiresXmlSpacePreserve
} from "@stll/docx-core";
import {
  getSingularRunPropertyChange,
  knownThemeColor,
  presetLineDashToken,
  SCHEME_COLOR_VALUE_BY_THEME_COLOR
} from "@stll/docx-core/model";
import { isValidHexColor } from "../../utils/colorResolver.js";
import { normalizeImageLuminancePercent } from "../../utils/imageLuminance.js";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import {
  resolveEffectExtents,
  resolveWrapDistances,
  serializeAnchorAttributes,
  serializeEffectExtent,
  serializeInlineAttributes,
  serializeSimplePos,
  serializeWrapDistances
} from "../drawingAnchor.js";
import { fieldStateAttributes } from "../fieldState.js";
import { serializeGraphicFrameLocks } from "../graphicFrameLocks.js";
import { DECORATIVE_EXTENSION_URI, DECORATIVE_NAMESPACE } from "../imageParser.js";
import { canReplayEditableImageRawXml } from "../imageRawXml.js";
import { serializeNonVisualDrawingNames } from "../nonVisualDrawingProps.js";
import { serializeBoundaryJoins } from "../reviewResolutionProvenance.js";
import { runHoldsPayload } from "../runPayload.js";
import {
  serializeEmptyRunProperties,
  serializePreviousRunProperties
} from "../runPropertyPresence.js";
import {
  replayableShapeAlternateContent,
  synchronizedTextShapeAlternateContent
} from "../shapeAlternateContent.js";
import { requiredWrapPolygon, serializeWrapPolygon } from "../wrapPolygon.js";
import { serializeParagraph } from "./paragraphSerializer.js";
import { serializeCellContent } from "./tableSerializer.js";
import { serializeTextFormatting } from "./textFormattingSerializer.js";
import { serializeTrackedChangeAttributes } from "./trackedChangeAttributes.js";
import { intAttr } from "./xmlUtils.js";
var nextAutoId = 1e5;
function resetAutoIdCounter() {
  nextAutoId = 1e5;
}
function getUniqueId(id) {
  if (id !== undefined && isValidOoxmlNumericId(id, "unsigned32")) {
    return String(id);
  }
  if (!isValidOoxmlNumericId(nextAutoId, "unsigned32")) {
    panic("DrawingML generated id space is exhausted.");
  }
  return String(nextAutoId++);
}
function serializeRunPropertyChange(change) {
  const previousRPrXml = serializeTextFormatting(change.previousFormatting) || "<w:rPr/>";
  return `<w:rPrChange ${serializeTrackedChangeAttributes(change.info)}${serializeBoundaryJoins(change.boundaryJoins)}${serializePreviousRunProperties(change.previousFormatting)}>${previousRPrXml}</w:rPrChange>`;
}
function serializeRunProperties(formatting, propertyChanges) {
  const propertyChange = getSingularRunPropertyChange(propertyChanges);
  return serializeTextFormatting(formatting, propertyChange ? [["rPrChange", serializeRunPropertyChange(propertyChange)]] : []);
}
function serializeTextContent(content) {
  const needsPreserve = requiresXmlSpacePreserve(content.text);
  const spaceAttr = needsPreserve ? ' xml:space="preserve"' : "";
  return `<w:t${spaceAttr}>${escapeXmlText(content.text)}</w:t>`;
}
function serializeTabContent(content) {
  if (!content.positional) {
    return "<w:tab/>";
  }
  const attrs = [
    content.positional.relativeTo ? ` w:relativeTo="${escapeXmlAttribute(content.positional.relativeTo)}"` : "",
    content.positional.alignment ? ` w:alignment="${escapeXmlAttribute(content.positional.alignment)}"` : "",
    content.positional.leader ? ` w:leader="${escapeXmlAttribute(content.positional.leader)}"` : ""
  ].join("");
  return `<w:ptab${attrs}/>`;
}
function serializeBreakContent(content) {
  if (content.sourceElement === "cr") {
    return "<w:cr/>";
  }
  const attrs = [];
  if (content.breakType === "page") {
    attrs.push('w:type="page"');
  } else if (content.breakType === "column") {
    attrs.push('w:type="column"');
  } else if (content.breakType === "textWrapping") {
    attrs.push('w:type="textWrapping"');
  }
  if (content.clear !== undefined) {
    attrs.push(`w:clear="${content.clear}"`);
  }
  if (attrs.length === 0) {
    return "<w:br/>";
  }
  return `<w:br ${attrs.join(" ")}/>`;
}
function serializeSymbolContent(content) {
  const font = content.font === "" ? "" : ` w:font="${escapeXmlAttribute(content.font)}"`;
  const char = content.char === "" ? "" : ` w:char="${escapeXmlAttribute(content.char)}"`;
  return `<w:sym${font}${char}/>`;
}
function serializeNoteReference(content) {
  let customMarkFollows = "";
  if (content.customMarkFollows !== undefined) {
    customMarkFollows = ` w:customMarkFollows="${content.customMarkFollows ? "1" : "0"}"`;
  }
  if (content.type === "footnoteRef") {
    return `<w:footnoteReference w:id="${content.id}"${customMarkFollows}/>`;
  }
  return `<w:endnoteReference w:id="${content.id}"${customMarkFollows}/>`;
}
function serializeFieldChar(content) {
  const attrs = [
    `w:fldCharType="${content.charType}"`,
    ...fieldStateAttributes(content)
  ];
  return `<w:fldChar ${attrs.join(" ")}/>`;
}
function serializeInstrText(content) {
  const needsPreserve = content.text.startsWith(" ") || content.text.endsWith(" ") || content.text.includes("  ");
  const spaceAttr = needsPreserve ? ' xml:space="preserve"' : "";
  return `<w:instrText${spaceAttr}>${escapeXmlText(content.text)}</w:instrText>`;
}
function serializeSoftHyphen(_content) {
  return "<w:softHyphen/>";
}
function serializeNoBreakHyphen(_content) {
  return "<w:noBreakHyphen/>";
}
function serializeDrawingColor(color) {
  if (!color) {
    return "";
  }
  if (color.rgb && isValidHexColor(color.rgb)) {
    return `<a:srgbClr val="${escapeXmlAttribute(color.rgb.replace("#", ""))}"/>`;
  }
  const themeColor = color.themeColor && knownThemeColor(color.themeColor);
  const schemeColor = themeColor ? SCHEME_COLOR_VALUE_BY_THEME_COLOR[themeColor] : null;
  if (schemeColor !== null) {
    let clr = `<a:schemeClr val="${schemeColor}"`;
    if (color.themeTint) {
      clr += `><a:tint val="${escapeXmlAttribute(color.themeTint)}"/></a:schemeClr>`;
    } else if (color.themeShade) {
      clr += `><a:shade val="${escapeXmlAttribute(color.themeShade)}"/></a:schemeClr>`;
    } else {
      clr += `/>`;
    }
    return clr;
  }
  return "";
}
function serializeFill(fill) {
  if (!fill) {
    return "";
  }
  if (fill.rawXml) {
    return fill.rawXml;
  }
  if (fill.type === "none") {
    return "<a:noFill/>";
  }
  if (fill.type === "solid" && fill.color) {
    return `<a:solidFill>${serializeDrawingColor(fill.color)}</a:solidFill>`;
  }
  if (fill.type === "gradient" && fill.gradient) {
    const g = fill.gradient;
    const stops = g.stops.map((s) => `<a:gs pos="${s.position}">${serializeDrawingColor(s.color)}</a:gs>`).join("");
    const direction = (() => {
      if (g.type === "linear") {
        return `<a:lin ang="${(g.angle ?? 0) * 60000}" scaled="${g.scaled === false ? 0 : 1}"/>`;
      }
      let path = "shape";
      if (g.type === "radial") {
        path = "circle";
      } else if (g.type === "rectangular") {
        path = "rect";
      }
      return `<a:path path="${path}"/>`;
    })();
    return `<a:gradFill><a:gsLst>${stops}</a:gsLst>${direction}</a:gradFill>`;
  }
  return "";
}
function serializeLineCap(cap) {
  if (cap === "round") {
    return "rnd";
  }
  if (cap === "square") {
    return "sq";
  }
  return "flat";
}
function serializeLineEnd(name, end) {
  const attrs = [
    end.type === undefined ? "" : ` type="${end.type}"`,
    end.width === undefined ? "" : ` w="${end.width}"`,
    end.length === undefined ? "" : ` len="${end.length}"`
  ].join("");
  return `<a:${name}${attrs}/>`;
}
function serializeOutline(outline) {
  if (!outline) {
    return "";
  }
  if (outline.rawXml) {
    return outline.rawXml;
  }
  const attrs = [];
  if (typeof outline.width === "number") {
    attrs.push(`w="${outline.width}"`);
  }
  if (outline.cap) {
    attrs.push(`cap="${serializeLineCap(outline.cap)}"`);
  }
  const parts = [];
  if (outline.color) {
    parts.push(`<a:solidFill>${serializeDrawingColor(outline.color)}</a:solidFill>`);
  }
  if (outline.dash) {
    parts.push(`<a:prstDash val="${escapeXmlAttribute(presetLineDashToken(outline.dash))}"/>`);
  }
  if (outline.join === "bevel") {
    parts.push("<a:bevel/>");
  } else if (outline.join === "round") {
    parts.push("<a:round/>");
  } else if (outline.join === "miter") {
    parts.push("<a:miter/>");
  }
  if (outline.headEnd) {
    parts.push(serializeLineEnd("headEnd", outline.headEnd));
  }
  if (outline.tailEnd) {
    parts.push(serializeLineEnd("tailEnd", outline.tailEnd));
  }
  if (parts.length === 0 && attrs.length === 0) {
    return "";
  }
  const open = `<a:ln${attrs.length ? ` ${attrs.join(" ")}` : ""}`;
  return parts.length === 0 ? `${open}/>` : `${open}>${parts.join("")}</a:ln>`;
}
function serializePosition(pos) {
  const parts = [];
  const h = pos.horizontal;
  parts.push(`<wp:positionH relativeFrom="${h.relativeTo}">`);
  if (h.alignment) {
    parts.push(`<wp:align>${h.alignment}</wp:align>`);
  } else {
    parts.push(`<wp:posOffset>${intAttr(h.posOffset)}</wp:posOffset>`);
  }
  parts.push("</wp:positionH>");
  const v = pos.vertical;
  parts.push(`<wp:positionV relativeFrom="${v.relativeTo}">`);
  if (v.alignment) {
    parts.push(`<wp:align>${v.alignment}</wp:align>`);
  } else {
    parts.push(`<wp:posOffset>${intAttr(v.posOffset)}</wp:posOffset>`);
  }
  parts.push("</wp:positionV>");
  return parts.join("");
}
var WRAP_CHILD_DISTANCE_KEYS = {
  square: ["distT", "distB", "distL", "distR"],
  tight: ["distL", "distR"],
  through: ["distL", "distR"],
  topAndBottom: ["distT", "distB"],
  behind: [],
  inFront: [],
  inline: []
};
var WRAP_CHILD_DECLARES_EFFECT_EXTENT = {
  square: true,
  tight: false,
  through: false,
  topAndBottom: true,
  behind: false,
  inFront: false,
  inline: false
};
function serializeWrap(wrap, effectExtent) {
  const wrapText = wrap.wrapText ? ` wrapText="${wrap.wrapText}"` : ' wrapText="bothSides"';
  const authored = resolveWrapDistances(wrap).wrapChild;
  const distances = {};
  for (const key of WRAP_CHILD_DISTANCE_KEYS[wrap.type]) {
    const value = authored[key];
    if (value !== undefined) {
      distances[key] = value;
    }
  }
  const dist = serializeWrapDistances(distances);
  const extent = effectExtent !== undefined && WRAP_CHILD_DECLARES_EFFECT_EXTENT[wrap.type] ? serializeEffectExtent(effectExtent) : "";
  switch (wrap.type) {
    case "square":
      return extent ? `<wp:wrapSquare${wrapText}${dist}>${extent}</wp:wrapSquare>` : `<wp:wrapSquare${wrapText}${dist}/>`;
    case "tight":
      return `<wp:wrapTight${wrapText}${dist}>${serializeWrapPolygon(requiredWrapPolygon(wrap.polygon))}</wp:wrapTight>`;
    case "through":
      return `<wp:wrapThrough${wrapText}${dist}>${serializeWrapPolygon(requiredWrapPolygon(wrap.polygon))}</wp:wrapThrough>`;
    case "topAndBottom":
      return extent ? `<wp:wrapTopAndBottom${dist}>${extent}</wp:wrapTopAndBottom>` : `<wp:wrapTopAndBottom${dist}/>`;
    case "behind":
    case "inFront":
      return "<wp:wrapNone/>";
    case "inline":
      return "<wp:wrapNone/>";
  }
}
var serializeTransformAttrs = (transform) => {
  if (transform === undefined) {
    return "";
  }
  const rot = transform.rotation === undefined ? "" : ` rot="${Math.round(transform.rotation * 60000)}"`;
  const flipH = transform.flipH === undefined ? "" : ` flipH="${transform.flipH ? 1 : 0}"`;
  const flipV = transform.flipV === undefined ? "" : ` flipV="${transform.flipV ? 1 : 0}"`;
  return `${rot}${flipH}${flipV}`;
};
function serializePicGraphic(image, imageRId, sharedId) {
  const cx = image.size.width;
  const cy = image.size.height;
  const rId = escapeXmlAttribute(imageRId);
  const id = sharedId;
  const picNames = serializeNonVisualDrawingNames({
    ...image.pictureNames,
    name: image.pictureNames?.name ?? image.filename ?? `image${id}`
  });
  const xfrmAttrs = serializeTransformAttrs(image.transform);
  const cropAttrs = [];
  if (image.crop?.left) {
    cropAttrs.push(`l="${Math.round(image.crop.left * 1e5)}"`);
  }
  if (image.crop?.top) {
    cropAttrs.push(`t="${Math.round(image.crop.top * 1e5)}"`);
  }
  if (image.crop?.right) {
    cropAttrs.push(`r="${Math.round(image.crop.right * 1e5)}"`);
  }
  if (image.crop?.bottom) {
    cropAttrs.push(`b="${Math.round(image.crop.bottom * 1e5)}"`);
  }
  const srcRectEl = cropAttrs.length > 0 ? `<a:srcRect ${cropAttrs.join(" ")}/>` : "";
  const luminanceAttrs = [];
  if (image.effects?.brightness !== undefined && Number.isFinite(image.effects.brightness)) {
    luminanceAttrs.push(`bright="${Math.round(normalizeImageLuminancePercent(image.effects.brightness) * 1000)}"`);
  }
  if (image.effects?.contrast !== undefined && Number.isFinite(image.effects.contrast)) {
    luminanceAttrs.push(`contrast="${Math.round(normalizeImageLuminancePercent(image.effects.contrast) * 1000)}"`);
  }
  const luminanceChild = luminanceAttrs.length === 0 ? "" : `<a:lum ${luminanceAttrs.join(" ")}/>`;
  const alphaChild = image.opacity !== undefined && image.opacity < 1 ? `<a:alphaModFix amt="${Math.round(Math.max(0, image.opacity) * 1e5)}"/>` : "";
  const blipChildren = `${luminanceChild}${alphaChild}`;
  const blipEl = blipChildren ? `<a:blip r:embed="${rId}">${blipChildren}</a:blip>` : `<a:blip r:embed="${rId}"/>`;
  return [
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">',
    '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">',
    '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">',
    "<pic:nvPicPr>",
    `<pic:cNvPr id="${id}"${picNames}/>`,
    "<pic:cNvPicPr/>",
    "</pic:nvPicPr>",
    "<pic:blipFill>",
    blipEl,
    srcRectEl,
    "<a:stretch><a:fillRect/></a:stretch>",
    "</pic:blipFill>",
    "<pic:spPr>",
    `<a:xfrm${xfrmAttrs}>`,
    '<a:off x="0" y="0"/>',
    `<a:ext cx="${intAttr(cx)}" cy="${intAttr(cy)}"/>`,
    "</a:xfrm>",
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>',
    image.outline ? serializeOutline(image.outline) : "",
    "</pic:spPr>",
    "</pic:pic>",
    "</a:graphicData>",
    "</a:graphic>"
  ].join("");
}
function serializeDocPrExtensions(image) {
  const preserved = image.docPrExtensions ?? [];
  const decorative = image.decorative === undefined ? "" : `<a:ext uri="${DECORATIVE_EXTENSION_URI}"><adec:decorative xmlns:adec="${DECORATIVE_NAMESPACE}" val="${image.decorative ? "1" : "0"}"/></a:ext>`;
  const entries = `${decorative}${preserved.join("")}`;
  return entries ? `<a:extLst>${entries}</a:extLst>` : "";
}
function serializeDocPrLinks(image) {
  const hover = image.hlinkHoverXml ?? "";
  const source = image.hlinkClickSource;
  if (source !== undefined && source.rId === image.hlinkRId) {
    return `${source.xml}${hover}`;
  }
  if (image.hlinkRId === undefined) {
    return hover;
  }
  return `<a:hlinkClick r:id="${escapeXmlAttribute(image.hlinkRId)}"/>${hover}`;
}
function serializeDrawingContent(content) {
  const image = content.image;
  const isFloating = image.wrap.type !== "inline";
  const cx = image.size.width;
  const cy = image.size.height;
  const effectExtents = resolveEffectExtents(image.wrap, image.padding);
  const effectExtentEl = serializeEffectExtent(effectExtents.drawing);
  const docPrId = getUniqueId(image.id);
  const docPrNames = serializeNonVisualDrawingNames({
    ...image.docPrName !== undefined ? { name: image.docPrName } : {},
    ...image.alt !== undefined ? { alt: image.alt } : {},
    ...image.title !== undefined ? { title: image.title } : {}
  });
  const hlinkClick = serializeDocPrLinks(image);
  const docPrHidden = image.hidden === undefined ? "" : ` hidden="${image.hidden ? "1" : "0"}"`;
  const docPrAttrs = `id="${docPrId}"${docPrNames}${docPrHidden}`;
  const docPrChildren = `${hlinkClick}${serializeDocPrExtensions(image)}`;
  const docPr = docPrChildren ? `<wp:docPr ${docPrAttrs}>${docPrChildren}</wp:docPr>` : `<wp:docPr ${docPrAttrs}/>`;
  const graphicFramePr = serializeGraphicFrameLocks(image.frameLocks);
  const graphic = image.rId === undefined ? "" : serializePicGraphic(image, image.rId, docPrId);
  if (!isFloating) {
    return [
      "<w:drawing>",
      `<wp:inline${serializeInlineAttributes(image.wrap)}>`,
      `<wp:extent cx="${intAttr(cx)}" cy="${intAttr(cy)}"/>`,
      effectExtentEl,
      docPr,
      graphicFramePr,
      graphic,
      "</wp:inline>",
      "</w:drawing>"
    ].join("");
  }
  const position = image.position ? serializePosition(image.position) : '<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>';
  const wrap = serializeWrap(image.wrap, effectExtents.wrapChild);
  return [
    "<w:drawing>",
    `<wp:anchor${serializeAnchorAttributes({
      anchor: image.anchor,
      wrap: image.wrap,
      behindDoc: image.wrap.type === "behind"
    })}>`,
    serializeSimplePos(image.anchor),
    position,
    `<wp:extent cx="${intAttr(cx)}" cy="${intAttr(cy)}"/>`,
    effectExtentEl,
    wrap,
    docPr,
    graphicFramePr,
    graphic,
    "</wp:anchor>",
    "</w:drawing>"
  ].join("");
}
function serializeShapeTextBody(blocks) {
  return blocks.length === 0 ? "" : serializeCellContent(blocks, serializeParagraph);
}
var serializeTextBodyAnchor = (anchor) => {
  switch (anchor) {
    case "top":
      return "t";
    case "middle":
      return "ctr";
    case "bottom":
      return "b";
    case "distributed":
      return "dist";
    case "justified":
      return "just";
    default:
      return anchor;
  }
};
function serializeGeometryAdjustments(shape) {
  if (!shape.geometryAdjustments || shape.geometryAdjustments.length === 0) {
    return "<a:avLst/>";
  }
  const adjustments = shape.geometryAdjustments.map(({ name, formula }) => `<a:gd name="${escapeXmlAttribute(name)}" fmla="${escapeXmlAttribute(formula)}"/>`).join("");
  return `<a:avLst>${adjustments}</a:avLst>`;
}
function serializeShapeContent(content) {
  const shape = content.shape;
  const cx = shape.size.width;
  const cy = shape.size.height;
  const isTextBox = shape.shapeType === "textBox";
  const isFloating = shape.wrap && shape.wrap.type !== "inline";
  const docPrId = getUniqueId(shape.id);
  const docPrNames = serializeNonVisualDrawingNames({
    ...shape.name !== undefined ? { name: shape.name } : {},
    ...shape.alt !== undefined ? { alt: shape.alt } : {},
    ...shape.title !== undefined ? { title: shape.title } : {}
  });
  const shapeNames = shape.shapeNames === undefined ? "" : `<wps:cNvPr id="${docPrId}"${serializeNonVisualDrawingNames(shape.shapeNames)}/>`;
  const xfrmAttrs = serializeTransformAttrs(shape.transform);
  const spPr = [
    "<wps:spPr>",
    `<a:xfrm${xfrmAttrs}>`,
    '<a:off x="0" y="0"/>',
    `<a:ext cx="${intAttr(cx)}" cy="${intAttr(cy)}"/>`,
    "</a:xfrm>",
    `<a:prstGeom prst="${shape.shapeType === "textBox" ? "rect" : shape.shapeType}">${serializeGeometryAdjustments(shape)}</a:prstGeom>`,
    serializeFill(shape.fill),
    serializeOutline(shape.outline),
    "</wps:spPr>"
  ].join("");
  let textBody = "";
  if (shape.textBody) {
    const tb = shape.textBody;
    const bpAttrs = ['rot="0"', 'vert="horz"'];
    if (tb.wordArt?.fromWordArt !== undefined) {
      bpAttrs.push(`fromWordArt="${tb.wordArt.fromWordArt ? "1" : "0"}"`);
    }
    if (tb.textWrap) {
      bpAttrs.push(`wrap="${tb.textWrap}"`);
    }
    if (tb.anchor) {
      bpAttrs.push(`anchor="${serializeTextBodyAnchor(tb.anchor)}"`);
    }
    if (tb.anchorCenter) {
      bpAttrs.push('anchorCtr="1"');
    }
    if (tb.margins) {
      if (tb.margins.left != null) {
        bpAttrs.push(`lIns="${intAttr(tb.margins.left)}"`);
      }
      if (tb.margins.top != null) {
        bpAttrs.push(`tIns="${intAttr(tb.margins.top)}"`);
      }
      if (tb.margins.right != null) {
        bpAttrs.push(`rIns="${intAttr(tb.margins.right)}"`);
      }
      if (tb.margins.bottom != null) {
        bpAttrs.push(`bIns="${intAttr(tb.margins.bottom)}"`);
      }
    }
    let autoFitXml = "";
    if (tb.autoFit === "shape") {
      autoFitXml = "<a:spAutoFit/>";
    } else if (tb.autoFit === "normal") {
      autoFitXml = "<a:normAutofit/>";
    } else if (tb.autoFit === "none") {
      autoFitXml = "<a:noAutofit/>";
    }
    const wordArtWarp = tb.wordArt?.preset ? `<a:prstTxWarp prst="${escapeXmlAttribute(tb.wordArt.preset)}">${tb.wordArt.adjustments && tb.wordArt.adjustments.length > 0 ? `<a:avLst>${tb.wordArt.adjustments.map(({ name, formula }) => `<a:gd name="${escapeXmlAttribute(name)}" fmla="${escapeXmlAttribute(formula)}"/>`).join("")}</a:avLst>` : "<a:avLst/>"}</a:prstTxWarp>` : "";
    const bodyPrChildren = `${wordArtWarp}${autoFitXml}`;
    const bodyPrXml = bodyPrChildren ? `<wps:bodyPr ${bpAttrs.join(" ")}>${bodyPrChildren}</wps:bodyPr>` : `<wps:bodyPr ${bpAttrs.join(" ")}/>`;
    if (isTextBox) {
      textBody = [
        "<wps:txbx><w:txbxContent>",
        serializeShapeTextBody(tb.content),
        "</w:txbxContent></wps:txbx>",
        bodyPrXml
      ].join("");
    } else {
      textBody = bodyPrXml;
    }
  }
  const wsp = [
    "<wps:wsp>",
    shapeNames,
    `<wps:cNvSpPr${isTextBox ? ' txBox="1"' : ""}/>`,
    spPr,
    textBody === "" ? "<wps:bodyPr/>" : textBody,
    "</wps:wsp>"
  ].join("");
  const graphic = [
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">',
    '<a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">',
    wsp,
    "</a:graphicData>",
    "</a:graphic>"
  ].join("");
  const shapeEffectExtents = resolveEffectExtents(shape.wrap, shape.wrap?.effectExtentSlots?.drawing);
  if (!isFloating) {
    return [
      "<w:drawing>",
      `<wp:inline${serializeInlineAttributes(shape.wrap)}>`,
      `<wp:extent cx="${intAttr(cx)}" cy="${intAttr(cy)}"/>`,
      serializeEffectExtent(shapeEffectExtents.drawing),
      `<wp:docPr id="${docPrId}"${docPrNames}/>`,
      "<wp:cNvGraphicFramePr/>",
      graphic,
      "</wp:inline>",
      "</w:drawing>"
    ].join("");
  }
  const position = shape.position ? serializePosition(shape.position) : '<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>';
  if (!shape.wrap) {
    panic("Floating shape must have a wrap property");
  }
  const wrap = serializeWrap(shape.wrap, shapeEffectExtents.wrapChild);
  return [
    "<w:drawing>",
    `<wp:anchor${serializeAnchorAttributes({
      anchor: shape.anchor,
      wrap: shape.wrap,
      behindDoc: shape.wrap.type === "behind"
    })}>`,
    serializeSimplePos(shape.anchor),
    position,
    `<wp:extent cx="${intAttr(cx)}" cy="${intAttr(cy)}"/>`,
    serializeEffectExtent(shapeEffectExtents.drawing),
    wrap,
    `<wp:docPr id="${docPrId}"${docPrNames}/>`,
    "<wp:cNvGraphicFramePr/>",
    graphic,
    "</wp:anchor>",
    "</w:drawing>"
  ].join("");
}
function serializeRunContent(content) {
  switch (content.type) {
    case "text":
      return serializeTextContent(content);
    case "tab":
      return serializeTabContent(content);
    case "break":
      return serializeBreakContent(content);
    case "symbol":
      return serializeSymbolContent(content);
    case "footnoteRef":
    case "endnoteRef":
      return serializeNoteReference(content);
    case "noteMarker":
      return content.kind === "footnote" ? "<w:footnoteRef/>" : "<w:endnoteRef/>";
    case "fieldChar":
      return serializeFieldChar(content);
    case "instrText":
      return serializeInstrText(content);
    case "softHyphen":
      return serializeSoftHyphen(content);
    case "noBreakHyphen":
      return serializeNoBreakHyphen(content);
    case "renderedPageBreak":
      return "<w:lastRenderedPageBreak/>";
    case "preservedXml":
      return content.xml;
    case "drawing":
      if (content.rawXml && canReplayEditableImageRawXml(content)) {
        return content.rawXml;
      }
      return serializeDrawingContent(content);
    case "shape": {
      const alternateContent = replayableShapeAlternateContent(content);
      if (alternateContent !== undefined) {
        return alternateContent;
      }
      const drawingXml = serializeShapeContent(content);
      return synchronizedTextShapeAlternateContent(content, drawingXml) ?? drawingXml;
    }
    default:
      return "";
  }
}
function serializeRun(run) {
  if (!runHoldsPayload(run)) {
    return "";
  }
  const parts = [];
  const rPrXml = serializeRunProperties(run.formatting, run.propertyChanges);
  if (rPrXml) {
    parts.push(rPrXml);
  }
  for (const content of run.content) {
    const contentXml = serializeRunContent(content);
    if (contentXml) {
      parts.push(contentXml);
    }
  }
  const attrs = serializePreservedAttributes(serializeEmptyRunProperties(run), run.preservedAttributes);
  return `<w:r${attrs.length > 0 ? ` ${attrs.join(" ")}` : ""}>${parts.join("")}</w:r>`;
}
function serializeRuns(runs) {
  return runs.map(serializeRun).join("");
}
function hasRunFormatting(run) {
  return run.formatting !== undefined && Object.keys(run.formatting).length > 0;
}
function getRunPlainText(run) {
  return run.content.filter((c) => c.type === "text").map((c) => c.text).join("");
}
function createEmptyRun() {
  return {
    type: "run",
    content: []
  };
}
function createTextRun(text, formatting) {
  return {
    type: "run",
    ...formatting !== undefined ? { formatting } : {},
    content: [{ type: "text", text }]
  };
}
function createBreakRun(breakType, formatting) {
  return {
    type: "run",
    ...formatting !== undefined ? { formatting } : {},
    content: [
      {
        type: "break",
        ...breakType !== undefined ? { breakType } : {}
      }
    ]
  };
}
function createTabRun(formatting) {
  return {
    type: "run",
    ...formatting !== undefined ? { formatting } : {},
    content: [{ type: "tab" }]
  };
}
export {
  createBreakRun,
  createEmptyRun,
  createTabRun,
  createTextRun,
  getRunPlainText,
  hasRunFormatting,
  resetAutoIdCounter,
  serializeRun,
  serializeRuns,
  serializeShapeTextBody
};
