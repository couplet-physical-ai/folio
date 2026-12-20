// src/internal/paragraphFormattingSerialization.ts
import { escapeXmlAttribute, serializeOnOffElement } from "@stll/docx-core";
import {
  outlineLevelStatedValue,
  paragraphNumberingSlots
} from "@stll/docx-core/model";
import { serializeSequenceChildren } from "@stll/docx-core/schema";
import { serializePreservedAttributes } from "../docx/attributeRemainder.js";
import { serializeBorder } from "../docx/serializer/borderSerializer.js";
import {
  serializeShading,
  serializeTextFormatting
} from "../docx/serializer/textFormattingSerializer.js";
import { intAttr } from "../docx/serializer/xmlUtils.js";
import { TRANSITIONAL_NAME_BY_STRICT_NAME } from "../docx/strictNames.gen.js";
import { createCapturedXmlSanitizer } from "../docx/verbatimCapture.js";
import { NAMESPACES, OOXML_NAMESPACE_SCOPE } from "../docx/xmlParser.js";
var isStyleSourcedParagraphNumbering = (numPr, numPrFromStyle) => numPr == null && numPrFromStyle != null;
var serializeParagraphBorders = (borders) => {
  if (!borders) {
    return "";
  }
  const { top, left, bottom, right, between, bar } = borders;
  const parts = [
    serializeBorder(top, "top"),
    serializeBorder(left, "left"),
    serializeBorder(bottom, "bottom"),
    serializeBorder(right, "right"),
    serializeBorder(between, "between"),
    serializeBorder(bar, "bar")
  ].filter(Boolean);
  return parts.length === 0 ? "" : `<w:pBdr>${parts.join("")}</w:pBdr>`;
};
var serializeTabStops = (tabs) => {
  if (!tabs || tabs.length === 0) {
    return "";
  }
  const tabElements = tabs.map((tab) => {
    const exhaustiveTab = tab;
    const { alignment, position, leader, preservedAttributes } = exhaustiveTab;
    const attrs = [`w:val="${alignment}"`, `w:pos="${intAttr(position)}"`];
    if (leader && leader !== "none") {
      attrs.push(`w:leader="${leader}"`);
    }
    return `<w:tab ${serializePreservedAttributes(attrs, preservedAttributes).join(" ")}/>`;
  });
  return `<w:tabs>${tabElements.join("")}</w:tabs>`;
};
var serializeSpacing = (formatting) => {
  const attrs = [];
  if (formatting.spaceBefore !== undefined) {
    attrs.push(`w:before="${intAttr(formatting.spaceBefore)}"`);
  }
  if (formatting.spaceAfter !== undefined) {
    attrs.push(`w:after="${intAttr(formatting.spaceAfter)}"`);
  }
  if (formatting.lineSpacing !== undefined) {
    attrs.push(`w:line="${intAttr(formatting.lineSpacing)}"`);
  }
  if (formatting.lineSpacingRule) {
    attrs.push(`w:lineRule="${formatting.lineSpacingRule}"`);
  }
  if (formatting.beforeAutospacing !== undefined) {
    attrs.push(`w:beforeAutospacing="${formatting.beforeAutospacing ? "1" : "0"}"`);
  }
  if (formatting.afterAutospacing !== undefined) {
    attrs.push(`w:afterAutospacing="${formatting.afterAutospacing ? "1" : "0"}"`);
  }
  const written = serializePreservedAttributes(attrs, formatting.spacingPreservedAttributes);
  return written.length === 0 ? "" : `<w:spacing ${written.join(" ")}/>`;
};
var INDENT_LEFT = TRANSITIONAL_NAME_BY_STRICT_NAME["CT_Ind @start"];
var INDENT_RIGHT = TRANSITIONAL_NAME_BY_STRICT_NAME["CT_Ind @end"];
var serializeIndentation = (formatting) => {
  const attrs = [];
  if (formatting.indentLeft !== undefined) {
    attrs.push(`w:${INDENT_LEFT}="${intAttr(formatting.indentLeft)}"`);
  }
  if (formatting.indentRight !== undefined) {
    attrs.push(`w:${INDENT_RIGHT}="${intAttr(formatting.indentRight)}"`);
  }
  if (formatting.indentFirstLine !== undefined) {
    const attribute = formatting.hangingIndent ? "hanging" : "firstLine";
    const value = formatting.hangingIndent ? Math.abs(formatting.indentFirstLine) : formatting.indentFirstLine;
    attrs.push(`w:${attribute}="${intAttr(value)}"`);
  }
  const written = serializePreservedAttributes(attrs, formatting.indentPreservedAttributes);
  return written.length === 0 ? "" : `<w:ind ${written.join(" ")}/>`;
};
var serializeNumbering = ({
  numPr,
  numberingChangeXml,
  numberingInsertionXml
}) => {
  const slots = numPr === undefined ? {} : paragraphNumberingSlots(numPr);
  const parts = [];
  if (slots.ilvl !== undefined) {
    parts.push(`<w:ilvl w:val="${intAttr(slots.ilvl)}"/>`);
  }
  if (slots.numId !== undefined) {
    parts.push(`<w:numId w:val="${intAttr(slots.numId)}"/>`);
  }
  const change = replayableNumberingChangeXml(numberingChangeXml);
  if (change !== null) {
    parts.push(change);
  }
  const insertion = replayableNumberingInsertionXml(numberingInsertionXml);
  if (insertion !== null) {
    parts.push(insertion);
  }
  return parts.length === 0 ? "" : `<w:numPr>${parts.join("")}</w:numPr>`;
};
var NUMBERING_CHANGE_ROOT_NAME = new Set([
  "numberingChange"
]);
var NUMBERING_INSERTION_ROOT_NAME = new Set(["ins"]);
var WORDPROCESSINGML_NAMESPACE = new Set([NAMESPACES.w]);
var replayableNumberingChangeXml = createCapturedXmlSanitizer({
  allowedLocalNames: NUMBERING_CHANGE_ROOT_NAME,
  allowedNamespaceUris: WORDPROCESSINGML_NAMESPACE,
  inheritedNamespaceScope: OOXML_NAMESPACE_SCOPE
});
var replayableNumberingInsertionXml = createCapturedXmlSanitizer({
  allowedLocalNames: NUMBERING_INSERTION_ROOT_NAME,
  allowedNamespaceUris: WORDPROCESSINGML_NAMESPACE,
  inheritedNamespaceScope: OOXML_NAMESPACE_SCOPE
});
var serializeFrameProperties = (frame) => {
  if (!frame) {
    return "";
  }
  const exhaustiveFrame = frame;
  const {
    dropCap,
    lines,
    width,
    height,
    hSpace,
    vSpace,
    hAnchor,
    vAnchor,
    x,
    y,
    xAlign,
    yAlign,
    wrap,
    preservedAttributes
  } = exhaustiveFrame;
  const attrs = [];
  if (dropCap)
    attrs.push(`w:dropCap="${dropCap}"`);
  if (lines !== undefined)
    attrs.push(`w:lines="${intAttr(lines)}"`);
  if (width !== undefined)
    attrs.push(`w:w="${intAttr(width)}"`);
  if (height !== undefined)
    attrs.push(`w:h="${intAttr(height)}"`);
  if (hSpace !== undefined)
    attrs.push(`w:hSpace="${intAttr(hSpace)}"`);
  if (vSpace !== undefined)
    attrs.push(`w:vSpace="${intAttr(vSpace)}"`);
  if (hAnchor)
    attrs.push(`w:hAnchor="${hAnchor}"`);
  if (vAnchor)
    attrs.push(`w:vAnchor="${vAnchor}"`);
  if (x !== undefined)
    attrs.push(`w:x="${x}"`);
  if (y !== undefined)
    attrs.push(`w:y="${y}"`);
  if (xAlign)
    attrs.push(`w:xAlign="${xAlign}"`);
  if (yAlign)
    attrs.push(`w:yAlign="${yAlign}"`);
  if (wrap)
    attrs.push(`w:wrap="${wrap}"`);
  const written = serializePreservedAttributes(attrs, preservedAttributes);
  return written.length === 0 ? "" : `<w:framePr ${written.join(" ")}/>`;
};
var modelSpacingProvenance = (spacingExplicit) => {
  if (spacingExplicit) {
    const exhaustiveProvenance = spacingExplicit;
    const { before: _before, after: _after } = exhaustiveProvenance;
  }
  return;
};
var MARK_PROPERTIES_OPEN = "<w:rPr>";
var MARK_PROPERTIES_CLOSE = "</w:rPr>";
var MARK_PROPERTIES_EMPTY = "<w:rPr/>";
var paragraphMarkPropertiesInner = (runProperties, runInWithNext) => {
  const xml = serializeTextFormatting(runProperties, runInWithNext === undefined ? [] : [["specVanish", serializeOnOffElement(runInWithNext, "specVanish")]]);
  if (xml === "") {
    return;
  }
  if (xml === MARK_PROPERTIES_EMPTY) {
    return "";
  }
  return xml.slice(MARK_PROPERTIES_OPEN.length, -MARK_PROPERTIES_CLOSE.length);
};
var modelParagraphFormattingEmission = (input) => {
  if (!input) {
    return {};
  }
  const formatting = input;
  const {
    alignment,
    bidi,
    kinsoku,
    autoSpaceDE,
    autoSpaceDN,
    overflowPunctuation,
    spaceBefore,
    spaceAfter,
    lineSpacing,
    lineSpacingRule,
    snapToGrid,
    beforeAutospacing,
    afterAutospacing,
    spacingExplicit,
    spacingPreservedAttributes,
    indentLeft,
    indentRight,
    indentFirstLine,
    hangingIndent,
    indentPreservedAttributes,
    borders,
    shading,
    tabs,
    keepNext,
    keepLines,
    widowControl,
    pageBreakBefore,
    contextualSpacing,
    numPr,
    numberingChangeXml,
    numberingInsertionXml,
    outlineLevel,
    styleId,
    frame,
    suppressLineNumbers,
    suppressAutoHyphens,
    runProperties,
    runInWithNext,
    preserved
  } = formatting;
  modelSpacingProvenance(spacingExplicit);
  const propertiesXml = serializeSequenceChildren({
    container: "paragraph-properties",
    preserved,
    modelled: [
      [
        "pStyle",
        styleId ? `<w:pStyle w:val="${escapeXmlAttribute(styleId)}"/>` : ""
      ],
      ["keepNext", serializeOnOffElement(keepNext, "keepNext")],
      ["keepLines", serializeOnOffElement(keepLines, "keepLines")],
      [
        "pageBreakBefore",
        serializeOnOffElement(pageBreakBefore, "pageBreakBefore")
      ],
      ["framePr", serializeFrameProperties(frame)],
      ["widowControl", serializeOnOffElement(widowControl, "widowControl")],
      [
        "numPr",
        serializeNumbering({
          numPr,
          numberingChangeXml,
          numberingInsertionXml
        })
      ],
      [
        "suppressLineNumbers",
        serializeOnOffElement(suppressLineNumbers, "suppressLineNumbers")
      ],
      ["pBdr", serializeParagraphBorders(borders)],
      ["shd", serializeShading(shading)],
      ["tabs", serializeTabStops(tabs)],
      [
        "suppressAutoHyphens",
        serializeOnOffElement(suppressAutoHyphens, "suppressAutoHyphens")
      ],
      ["kinsoku", serializeOnOffElement(kinsoku, "kinsoku")],
      ["autoSpaceDE", serializeOnOffElement(autoSpaceDE, "autoSpaceDE")],
      ["autoSpaceDN", serializeOnOffElement(autoSpaceDN, "autoSpaceDN")],
      [
        "overflowPunct",
        serializeOnOffElement(overflowPunctuation, "overflowPunct")
      ],
      ["bidi", serializeOnOffElement(bidi, "bidi")],
      ["snapToGrid", serializeOnOffElement(snapToGrid, "snapToGrid")],
      [
        "spacing",
        serializeSpacing({
          spaceBefore,
          spaceAfter,
          lineSpacing,
          lineSpacingRule,
          beforeAutospacing,
          afterAutospacing,
          spacingPreservedAttributes
        })
      ],
      [
        "ind",
        serializeIndentation({
          indentLeft,
          indentRight,
          indentFirstLine,
          hangingIndent,
          indentPreservedAttributes
        })
      ],
      [
        "contextualSpacing",
        serializeOnOffElement(contextualSpacing, "contextualSpacing")
      ],
      ["jc", alignment ? `<w:jc w:val="${alignment}"/>` : ""],
      [
        "outlineLvl",
        outlineLevel === undefined ? "" : `<w:outlineLvl w:val="${outlineLevelStatedValue(outlineLevel)}"/>`
      ]
    ]
  }).join("");
  const paragraphMarkPropertiesInnerXml = paragraphMarkPropertiesInner(runProperties, runInWithNext);
  const emission = {};
  if (propertiesXml)
    emission.propertiesXml = propertiesXml;
  if (paragraphMarkPropertiesInnerXml !== undefined) {
    emission.paragraphMarkPropertiesInnerXml = paragraphMarkPropertiesInnerXml;
  }
  return emission;
};
var serializeParagraphPropertySet = ({
  formatting,
  markPropertiesPrefixXml = "",
  markPropertiesSuffixXml = "",
  sectionPropertiesXml = "",
  propertyChangesXml = []
}) => {
  const modeled = modelParagraphFormattingEmission(formatting);
  const markProperties = modeled.paragraphMarkPropertiesInnerXml;
  const markInner = `${markPropertiesPrefixXml}${markProperties ?? ""}${markPropertiesSuffixXml}`;
  let markXml = "";
  if (markInner !== "" || markProperties !== undefined) {
    markXml = markInner === "" ? "<w:rPr/>" : `<w:rPr>${markInner}</w:rPr>`;
  }
  const inner = [
    modeled.propertiesXml ?? "",
    markXml,
    sectionPropertiesXml,
    ...propertyChangesXml
  ].join("");
  return inner === "" ? "" : `<w:pPr>${inner}</w:pPr>`;
};
export {
  isStyleSourcedParagraphNumbering,
  modelParagraphFormattingEmission,
  serializeParagraphPropertySet
};
