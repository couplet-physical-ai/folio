// src/docx/paragraphTextBoxEnrichment.ts
import { DRAWING_RAW_XML_MODES } from "@stll/docx-core/model";
import { pixelsToEmu } from "../utils/units.js";
import {
  groupTextBoxText,
  groupTextContentFingerprint
} from "./drawingGroupChildren.js";
import { groupPreviewTextBoxes } from "./groupDrawingParser.js";
import { parseParagraph } from "./paragraphParser.js";
import { consolidateParagraphContent } from "./runConsolidator.js";
import { captureShapeAlternateContent } from "./shapeAlternateContent.js";
import { parseTextBoxContent } from "./textBoxContentParser.js";
import {
  getTextBoxContentElement,
  parseTextBox,
  parseTextBoxFromShape,
  scanRunForTextBoxDrawings
} from "./textBoxParser.js";
import { isVmlPictParsedByRunParser, vmlTextBoxParts } from "./vmlImageParser.js";
import {
  findChildByLocalName,
  findDeep,
  findWordprocessingChild,
  getAttribute,
  getChildElements,
  getLocalName
} from "./xmlParser.js";
var VML_HORIZONTAL_RELATIVES = new Set([
  "character",
  "column",
  "insideMargin",
  "leftMargin",
  "margin",
  "outsideMargin",
  "page",
  "rightMargin"
]);
var VML_VERTICAL_RELATIVES = new Set([
  "insideMargin",
  "line",
  "margin",
  "outsideMargin",
  "page",
  "paragraph",
  "topMargin",
  "bottomMargin"
]);
var VML_TEXTBOX_INSET_DEFAULTS = [
  "0.1in",
  "0.05in",
  "0.1in",
  "0.05in"
];
var MAX_VML_TEXTBOX_INSET_TOKEN_CHARACTERS = 64;
var MAX_VML_STYLE_CHARACTERS = 16384;
var parseVmlStyle = (value) => {
  const declarations = {};
  if (!value || value.length > MAX_VML_STYLE_CHARACTERS) {
    return declarations;
  }
  for (const declaration of value.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) {
      continue;
    }
    const key = declaration.slice(0, separator).trim().toLowerCase();
    if (key) {
      declarations[key] = declaration.slice(separator + 1).trim();
    }
  }
  return declarations;
};
var vmlLengthToPixels = (value) => {
  const match = /^(?<amount>-?(?:\d+(?:\.\d+)?|\.\d+))\s*(?<unit>pt|in|px|cm|mm|pc)?$/iu.exec(value?.trim() ?? "");
  const amount = Number.parseFloat(match?.groups?.["amount"] ?? "");
  if (!Number.isFinite(amount)) {
    return;
  }
  switch (match?.groups?.["unit"]?.toLowerCase()) {
    case "pt":
      return amount / 72 * 96;
    case "in":
      return amount * 96;
    case "cm":
      return amount / 2.54 * 96;
    case "mm":
      return amount / 25.4 * 96;
    case "pc":
      return amount * 16;
    case "px":
    case undefined:
      return amount;
    default:
      return;
  }
};
var horizontalRelativeTo = (value) => {
  for (const relative of VML_HORIZONTAL_RELATIVES) {
    if (relative.toLowerCase() === value?.toLowerCase()) {
      return relative;
    }
  }
  return "character";
};
var verticalRelativeTo = (value) => {
  for (const relative of VML_VERTICAL_RELATIVES) {
    if (relative.toLowerCase() === value?.toLowerCase()) {
      return relative;
    }
  }
  return "paragraph";
};
var parseVmlInsetFields = (rawInset) => {
  const fields = [];
  let offset = 0;
  let segmentHasField = false;
  while (offset <= rawInset.length) {
    while (/\s/u.test(rawInset.charAt(offset))) {
      offset += 1;
    }
    if (offset >= rawInset.length) {
      if (!segmentHasField) {
        fields.push(undefined);
      }
      return fields.length <= VML_TEXTBOX_INSET_DEFAULTS.length ? fields : undefined;
    }
    if (rawInset.charAt(offset) === ",") {
      if (!segmentHasField) {
        fields.push(undefined);
      }
      if (fields.length > VML_TEXTBOX_INSET_DEFAULTS.length) {
        return;
      }
      segmentHasField = false;
      offset += 1;
      continue;
    }
    const tokenStart = offset;
    while (offset < rawInset.length && !/[,\s]/u.test(rawInset.charAt(offset))) {
      offset += 1;
      if (offset - tokenStart > MAX_VML_TEXTBOX_INSET_TOKEN_CHARACTERS) {
        return;
      }
    }
    fields.push(rawInset.slice(tokenStart, offset));
    if (fields.length > VML_TEXTBOX_INSET_DEFAULTS.length) {
      return;
    }
    segmentHasField = true;
  }
  return;
};
var parseVmlInsets = (textBoxEl) => {
  const rawInset = getAttribute(textBoxEl, null, "inset") ?? "";
  const fields = parseVmlInsetFields(rawInset);
  if (!fields) {
    return;
  }
  const [left, top, right, bottom] = VML_TEXTBOX_INSET_DEFAULTS.map((fallback, index) => vmlLengthToPixels(fields.at(index) ?? fallback));
  if (left === undefined || top === undefined || right === undefined || bottom === undefined) {
    return;
  }
  return {
    left: pixelsToEmu(left),
    top: pixelsToEmu(top),
    right: pixelsToEmu(right),
    bottom: pixelsToEmu(bottom)
  };
};
var parseVmlFill = (shapeEl) => getAttribute(shapeEl, null, "filled")?.toLowerCase() === "f" ? { type: "none" } : undefined;
var parseVmlOutline = (shapeEl) => {
  if (["0", "f", "false"].includes(getAttribute(shapeEl, null, "stroked")?.trim().toLowerCase() ?? "")) {
    return;
  }
  const rawColor = getAttribute(shapeEl, null, "strokecolor");
  const colorMatch = rawColor?.match(/^#?([0-9a-f]{6})$/i);
  const color = colorMatch?.at(1)?.toUpperCase();
  const rawWidth = getAttribute(shapeEl, null, "strokeweight");
  const widthPixels = rawWidth === null || rawWidth === undefined ? undefined : vmlLengthToPixels(rawWidth);
  const positiveWidthPixels = widthPixels !== undefined && widthPixels > 0 ? widthPixels : undefined;
  if (color === undefined && positiveWidthPixels === undefined) {
    return;
  }
  return {
    ...color === undefined ? {} : { color: { rgb: color } },
    ...positiveWidthPixels === undefined ? {} : { width: pixelsToEmu(positiveWidthPixels) }
  };
};
var parseVmlTextAnchor = (value) => {
  switch (value?.toLowerCase()) {
    case "top":
      return "top";
    case "middle":
      return "middle";
    case "bottom":
      return "bottom";
    default:
      return;
  }
};
var vmlWrapType = (positioned, zIndex) => {
  if (!positioned) {
    return "inline";
  }
  if (Number.isFinite(zIndex) && zIndex < 0) {
    return "behind";
  }
  return "inFront";
};
var enrichParagraphTextBoxes = (paragraph, paraXml, styles, theme, numbering, rels, media, parseTable, previews, context) => {
  enrichTextBoxRuns({
    content: paragraph.content,
    xmlChildren: getChildElements(paraXml),
    styles,
    theme,
    numbering,
    rels,
    media,
    parseTable,
    previews,
    context
  });
  liftGroupTextBoxes(paragraph.content, {
    styles,
    theme,
    numbering,
    rels,
    media,
    parseTable,
    previews
  });
  paragraph.content = consolidateParagraphContent(paragraph.content);
};
var liftedGroupPreviews = new WeakSet;
var liftGroupTextBoxes = (content, parsers) => {
  for (const item of content) {
    switch (item.type) {
      case "run":
        liftGroupTextBoxesInRun(item, parsers);
        break;
      case "hyperlink":
        liftGroupTextBoxes(item.children, parsers);
        break;
      case "inlineSdt":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        liftGroupTextBoxes(item.content, parsers);
        break;
      default:
        break;
    }
  }
};
var liftGroupTextBoxesInRun = (run, parsers) => {
  if (!run.content.some((item) => item.type === "drawing")) {
    return;
  }
  const lifted = [];
  for (const item of run.content) {
    lifted.push(item);
    if (item.type !== "drawing" || item.rawXmlMode !== DRAWING_RAW_XML_MODES.PREVIEW_ONLY) {
      continue;
    }
    const frames = groupPreviewTextBoxes(item.image);
    if (!frames || liftedGroupPreviews.has(item.image)) {
      continue;
    }
    liftedGroupPreviews.add(item.image);
    const liftedTextBoxes = [];
    for (const frame of frames) {
      const shape = groupTextBoxShape(item.image, frame, parsers);
      if (shape?.groupChild) {
        lifted.push({ type: "shape", shape });
        liftedTextBoxes.push({
          path: shape.groupChild.path,
          text: shape.groupChild.text
        });
      }
    }
    const [first, ...rest] = liftedTextBoxes;
    if (first !== undefined)
      item.liftedTextBoxes = [first, ...rest];
  }
  run.content = lifted;
};
var groupTextBoxShape = (groupImage, frame, {
  styles,
  theme,
  numbering,
  rels,
  media,
  parseTable,
  previews
}) => {
  const position = groupImage.position;
  const horizontalOffset = position?.horizontal.posOffset;
  const verticalOffset = position?.vertical.posOffset;
  if (!position || horizontalOffset === undefined || verticalOffset === undefined) {
    return;
  }
  const size = {
    width: Math.round(frame.width),
    height: Math.round(frame.height)
  };
  const textBox = parseTextBoxFromShape(frame.wsp, size);
  const txbxContent = findChildByLocalName(findChildByLocalName(frame.wsp, "txbx"), "txbxContent");
  const content = parseTextBoxContent(txbxContent, parseParagraph, parseTable, styles, theme, numbering, rels, media, previews);
  const transform = frame.rotation !== 0 || frame.flipH || frame.flipV ? {
    ...frame.rotation !== 0 ? { rotation: frame.rotation } : {},
    ...frame.flipH ? { flipH: true } : {},
    ...frame.flipV ? { flipV: true } : {}
  } : undefined;
  const shape = {
    type: "shape",
    shapeType: "textBox",
    size,
    ...textBox?.name !== undefined ? { name: textBox.name } : {},
    ...textBox?.alt !== undefined ? { alt: textBox.alt } : {},
    ...textBox?.title !== undefined ? { title: textBox.title } : {},
    position: {
      horizontal: {
        relativeTo: position.horizontal.relativeTo,
        posOffset: Math.round(horizontalOffset + frame.x)
      },
      vertical: {
        relativeTo: position.vertical.relativeTo,
        posOffset: Math.round(verticalOffset + frame.y)
      }
    },
    wrap: { type: groupImage.wrap.type === "behind" ? "behind" : "inFront" },
    ...groupImage.anchor !== undefined ? { anchor: { ...groupImage.anchor } } : {},
    ...textBox?.fill !== undefined ? { fill: textBox.fill } : {},
    ...textBox?.outline !== undefined ? { outline: textBox.outline } : {},
    ...transform !== undefined ? { transform } : {},
    textBody: {
      content,
      ...textBox?.autoFit !== undefined ? { autoFit: textBox.autoFit } : {},
      ...textBox?.textWrap !== undefined ? { textWrap: textBox.textWrap } : {},
      ...textBox?.verticalAlign !== undefined ? { anchor: textBox.verticalAlign } : {},
      ...textBox?.margins !== undefined ? { margins: textBox.margins } : {}
    },
    groupChild: {
      path: frame.path,
      text: groupTextBoxText(frame.wsp),
      content: groupTextContentFingerprint(content)
    }
  };
  if (textBox?.id) {
    shape.id = textBox.id;
  }
  return shape;
};
var trackedChangeTypeFromXml = (localName) => {
  if (localName === "ins") {
    return "insertion";
  }
  if (localName === "del") {
    return "deletion";
  }
  if (localName === "moveFrom" || localName === "moveTo") {
    return localName;
  }
  return;
};
var enrichTextBoxRuns = ({
  content,
  xmlChildren,
  styles,
  theme,
  numbering,
  rels,
  media,
  parseTable,
  previews,
  context
}) => {
  let parsedIndex = 0;
  let lastConsumedRun;
  for (const xmlChild of xmlChildren) {
    const localName = getLocalName(xmlChild.name ?? "");
    if (localName === "pPr") {
      continue;
    }
    const trackedChangeType = trackedChangeTypeFromXml(localName);
    const parsedContent = content[parsedIndex];
    if (trackedChangeType && parsedContent?.type === trackedChangeType) {
      enrichTextBoxRuns({
        content: parsedContent.content,
        xmlChildren: getChildElements(xmlChild),
        styles,
        theme,
        numbering,
        rels,
        media,
        parseTable,
        previews,
        context
      });
    }
    if (localName === "sdt" && parsedContent?.type === "inlineSdt") {
      const properties = parsedContent.properties;
      const nestedContent = [];
      let lastSegmentIndex = parsedIndex;
      for (let index = parsedIndex;index < content.length; index += 1) {
        const candidate = content[index];
        if (candidate?.type !== "inlineSdt" || candidate.properties !== properties) {
          continue;
        }
        nestedContent.push(...candidate.content);
        lastSegmentIndex = index;
      }
      const sdtContent = getChildElements(xmlChild).find((child) => getLocalName(child.name ?? "") === "sdtContent");
      if (sdtContent) {
        enrichTextBoxRuns({
          content: nestedContent,
          xmlChildren: getChildElements(sdtContent),
          styles,
          theme,
          numbering,
          rels,
          media,
          parseTable,
          previews,
          context
        });
      }
      parsedIndex = lastSegmentIndex + 1;
      continue;
    }
    if (localName !== "r") {
      if (parsedIndex < content.length && parsedContent?.type !== "run") {
        parsedIndex += 1;
      }
      continue;
    }
    const { textBoxDrawings, vmlTextBoxes, hasNonTextBoxContent } = scanRunForTextBoxDrawings({
      xmlRun: xmlChild,
      claimedByRunParser: (pictElement) => isVmlPictParsedByRunParser(pictElement, rels, media)
    });
    const parsedRun = parsedContent?.type === "run" ? parsedContent : undefined;
    const targetRun = parsedRun ?? (hasNonTextBoxContent ? lastConsumedRun : undefined);
    const targetRunMatchesXml = targetRun !== undefined && (hasNonTextBoxContent || parsedRun?.content.length === 0);
    const fillsEmptyCarrier = targetRunMatchesXml && !hasNonTextBoxContent && parsedRun !== undefined;
    for (const {
      drawing: runEl,
      alternateContent: source
    } of textBoxDrawings) {
      const textBox = parseTextBox(runEl, context);
      if (!textBox) {
        continue;
      }
      const wsp = findDeep(runEl, "wps", "wsp");
      if (wsp) {
        const txbxContentEl = getTextBoxContentElement(wsp);
        if (txbxContentEl) {
          textBox.content = parseTextBoxContent(txbxContentEl, parseParagraph, parseTable, styles, theme, numbering, rels, media, previews);
        }
      }
      const shape = {
        type: "shape",
        shapeType: "textBox",
        size: textBox.size,
        ...textBox.name !== undefined ? { name: textBox.name } : {},
        ...textBox.alt !== undefined ? { alt: textBox.alt } : {},
        ...textBox.title !== undefined ? { title: textBox.title } : {},
        ...textBox.position !== undefined ? { position: textBox.position } : {},
        ...textBox.wrap !== undefined ? { wrap: textBox.wrap } : {},
        ...textBox.anchor !== undefined ? { anchor: textBox.anchor } : {},
        ...textBox.fill !== undefined ? { fill: textBox.fill } : {},
        ...textBox.outline !== undefined ? { outline: textBox.outline } : {},
        textBody: {
          content: textBox.content,
          ...textBox.autoFit !== undefined ? { autoFit: textBox.autoFit } : {},
          ...textBox.textWrap !== undefined ? { textWrap: textBox.textWrap } : {},
          ...textBox.verticalAlign !== undefined ? { anchor: textBox.verticalAlign } : {},
          ...textBox.margins !== undefined ? { margins: textBox.margins } : {},
          ...textBox.wordArt !== undefined ? { wordArt: textBox.wordArt } : {}
        }
      };
      if (textBox.id) {
        shape.id = textBox.id;
      }
      const alternateContent = source && captureShapeAlternateContent({
        shape,
        alternateContent: source.element,
        branch: source.branch,
        drawing: runEl
      });
      const shapeContent = {
        type: "shape",
        shape,
        ...alternateContent ? { alternateContent } : {}
      };
      if (targetRunMatchesXml) {
        targetRun.content.push(shapeContent);
      } else {
        const newRun = { type: "run", content: [shapeContent] };
        content.splice(parsedIndex, 0, newRun);
        lastConsumedRun = newRun;
        parsedIndex += 1;
      }
    }
    for (const pictEl of vmlTextBoxes) {
      const shape = parseVmlTextBoxShape(pictEl, {
        styles,
        theme,
        numbering,
        rels,
        media,
        parseTable,
        previews
      });
      if (!shape) {
        continue;
      }
      const shapeContent = { type: "shape", shape };
      if (targetRunMatchesXml) {
        targetRun.content.push(shapeContent);
      } else {
        const newRun = { type: "run", content: [shapeContent] };
        content.splice(parsedIndex, 0, newRun);
        lastConsumedRun = newRun;
        parsedIndex += 1;
      }
    }
    if ((hasNonTextBoxContent || fillsEmptyCarrier) && parsedRun) {
      lastConsumedRun = parsedRun;
      parsedIndex += 1;
    }
    if (findWordprocessingChild(xmlChild, "commentReference") && content[parsedIndex]?.type === "commentReference") {
      parsedIndex += 1;
    }
  }
};
var parseVmlTextBoxShape = (pictEl, {
  styles,
  theme,
  numbering,
  rels,
  media,
  parseTable,
  previews
}) => {
  const parts = vmlTextBoxParts(pictEl);
  if (!parts) {
    return null;
  }
  const { shape: shapeEl, textBox: textBoxEl, content: contentEl } = parts;
  const style = parseVmlStyle(getAttribute(shapeEl, null, "style"));
  const textBoxStyle = parseVmlStyle(getAttribute(textBoxEl, null, "style"));
  const width = vmlLengthToPixels(style["width"]);
  const height = vmlLengthToPixels(style["height"]);
  if (width === undefined || height === undefined || width <= 0 || height <= 0) {
    return null;
  }
  const left = vmlLengthToPixels(style["margin-left"] ?? style["left"]);
  const top = vmlLengthToPixels(style["margin-top"] ?? style["top"]);
  const positioned = style["position"]?.toLowerCase() === "absolute";
  const zIndex = Number.parseInt(style["z-index"] ?? "", 10);
  const margins = parseVmlInsets(textBoxEl);
  const anchor = parseVmlTextAnchor(textBoxStyle["v-text-anchor"]);
  const fill = parseVmlFill(shapeEl);
  const outline = parseVmlOutline(shapeEl);
  const shape = {
    type: "shape",
    shapeType: "textBox",
    size: { width: pixelsToEmu(width), height: pixelsToEmu(height) },
    ...fill === undefined ? {} : { fill },
    ...outline === undefined ? {} : { outline },
    wrap: { type: vmlWrapType(positioned, zIndex) },
    textBody: {
      content: parseTextBoxContent(contentEl, parseParagraph, parseTable, styles, theme, numbering, rels, media, previews),
      ...margins === undefined ? {} : { margins },
      ...anchor === undefined ? {} : { anchor }
    }
  };
  const id = getAttribute(shapeEl, null, "id");
  if (id) {
    shape.id = id;
  }
  if (positioned) {
    shape.position = {
      horizontal: {
        relativeTo: horizontalRelativeTo(style["mso-position-horizontal-relative"]),
        posOffset: pixelsToEmu(left ?? 0)
      },
      vertical: {
        relativeTo: verticalRelativeTo(style["mso-position-vertical-relative"]),
        posOffset: pixelsToEmu(top ?? 0)
      }
    };
  }
  return shape;
};
export {
  enrichParagraphTextBoxes
};
