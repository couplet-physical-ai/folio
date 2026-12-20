// src/docx/serializer/tableSerializer.ts
import { escapeXmlAttribute, serializeOnOffElement } from "@stll/docx-core";
import { themeColorToken } from "@stll/docx-core/model";
import { serializeSequenceChildren } from "@stll/docx-core/schema";
import { canonicalJson } from "../../utils/canonicalJson.js";
import { isValidHexColor } from "../../utils/colorResolver.js";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import { withPreservedChildren } from "../containerChildren.js";
import { TRANSITIONAL_NAME_BY_STRICT_NAME } from "../strictNames.gen.js";
import { liveGridColumnCount, modelTableGrid } from "../tableGridXml.js";
import { TABLE_LOOK_FLAGS } from "../tableLook.js";
import {
  parseTableCellProperties,
  parseTableGridChange,
  parseTableGridWidthFields,
  parseTableProperties,
  parseTablePropertyExceptions,
  parseTableRowProperties
} from "../tableParser.js";
import { serializeEmptyRowProperties } from "../tableRowPropertyPresence.js";
import {
  findChildren,
  OOXML_NAMESPACE_SCOPE,
  parseXml
} from "../xmlParser.js";
import { serializeBlockCustomXml } from "./blockCustomXmlSerializer.js";
import { serializeBlockSdt } from "./blockSdtSerializer.js";
import { serializeBorder } from "./borderSerializer.js";
import {
  serializeBookmarkMarker,
  serializeCommentRangeMarker,
  serializeMoveRangeMarker
} from "./markupRangeAttributes.js";
import { serializeSdtWrapper } from "./sdtPropertiesSerializer.js";
import { serializeTrackedChangeAttributes } from "./trackedChangeAttributes.js";
import { intAttr } from "./xmlUtils.js";
var withRevisionChildren = (sourceXml, revisions) => {
  const written = revisions.join("");
  if (written.length === 0) {
    return sourceXml;
  }
  if (sourceXml.endsWith("/>")) {
    const name = sourceXml.slice(1, sourceXml.length - 2).split(/[\s/]/u)[0] ?? "";
    return `${sourceXml.slice(0, -2)}>${written}</${name}>`;
  }
  const close = sourceXml.lastIndexOf("</");
  return close === -1 ? sourceXml : `${sourceXml.slice(0, close)}${written}${sourceXml.slice(close)}`;
};
var rowStructuralChangeXml = (change) => {
  if (change?.type === "tableRowInsertion") {
    return {
      name: "ins",
      xml: `<w:ins ${serializeTrackedChangeAttributes(change.info)}/>`
    };
  }
  if (change?.type === "tableRowDeletion") {
    return {
      name: "del",
      xml: `<w:del ${serializeTrackedChangeAttributes(change.info)}/>`
    };
  }
  return;
};
var cellStructuralChangeXml = (change) => {
  if (change?.type === "tableCellInsertion") {
    return {
      name: "cellIns",
      xml: `<w:cellIns ${serializeTrackedChangeAttributes(change.info)}/>`
    };
  }
  if (change?.type === "tableCellDeletion") {
    return {
      name: "cellDel",
      xml: `<w:cellDel ${serializeTrackedChangeAttributes(change.info)}/>`
    };
  }
  if (change?.type !== "tableCellMerge") {
    return;
  }
  const attrs = [serializeTrackedChangeAttributes(change.info)];
  if (change.verticalMerge) {
    attrs.push(`w:vMerge="${change.verticalMerge === "continue" ? "cont" : "rest"}"`);
  }
  if (change.verticalMergeOriginal) {
    attrs.push(`w:vMergeOrig="${change.verticalMergeOriginal === "continue" ? "cont" : "rest"}"`);
  }
  return { name: "cellMerge", xml: `<w:cellMerge ${attrs.join(" ")}/>` };
};
var structuralChangeEntry = (name, change) => [
  name,
  change?.name === name ? change.xml : ""
];
var withoutCaptures = (formatting) => {
  const {
    sourceXml: _source,
    gridSourceXml: _grid,
    ...rest
  } = formatting ?? {};
  return rest;
};
var verifiedSourceXml = (formatting, parse) => {
  if (formatting === undefined || formatting.sourceXml === undefined) {
    return null;
  }
  const { sourceXml } = formatting;
  const reparsed = parse(parseXml(sourceXml, OOXML_NAMESPACE_SCOPE).elements?.[0] ?? null);
  return canonicalJson(withoutCaptures(reparsed)) === canonicalJson(withoutCaptures(formatting)) ? sourceXml : null;
};
function serializeMeasurement(measurement, elementName) {
  if (!measurement) {
    return "";
  }
  const attrs = [
    `w:w="${intAttr(measurement.value)}"`,
    `w:type="${measurement.type}"`
  ];
  return `<w:${elementName} ${attrs.join(" ")}/>`;
}
var BORDER_LEFT = TRANSITIONAL_NAME_BY_STRICT_NAME["CT_Border start"];
var BORDER_RIGHT = TRANSITIONAL_NAME_BY_STRICT_NAME["CT_Border end"];
function serializeTableBorderParts(borders) {
  const parts = [];
  const appendBorder = (border, name) => {
    const xml = serializeBorder(border, name);
    if (xml) {
      parts.push(xml);
    }
  };
  appendBorder(borders.top, "top");
  appendBorder(borders.left, BORDER_LEFT);
  appendBorder(borders.bottom, "bottom");
  appendBorder(borders.right, BORDER_RIGHT);
  appendBorder(borders.insideH, "insideH");
  appendBorder(borders.insideV, "insideV");
  return parts;
}
function serializeTableBorders(borders, elementName) {
  if (!borders) {
    return "";
  }
  const parts = serializeTableBorderParts(borders);
  if (parts.length === 0) {
    return "";
  }
  return `<w:${elementName}>${parts.join("")}</w:${elementName}>`;
}
function serializeTableCellBorders(borders) {
  if (!borders) {
    return "";
  }
  const parts = serializeTableBorderParts(borders);
  const topLeftToBottomRight = serializeBorder(borders.topLeftToBottomRight, "tl2br");
  if (topLeftToBottomRight) {
    parts.push(topLeftToBottomRight);
  }
  const topRightToBottomLeft = serializeBorder(borders.topRightToBottomLeft, "tr2bl");
  if (topRightToBottomLeft) {
    parts.push(topRightToBottomLeft);
  }
  return parts.length > 0 ? `<w:tcBorders>${parts.join("")}</w:tcBorders>` : "";
}
var MARGIN_LEFT = TRANSITIONAL_NAME_BY_STRICT_NAME["CT_TblWidth start"];
var MARGIN_RIGHT = TRANSITIONAL_NAME_BY_STRICT_NAME["CT_TblWidth end"];
function serializeCellMargins(margins, elementName) {
  if (!margins) {
    return "";
  }
  const parts = [];
  if (margins.top) {
    parts.push(serializeMeasurement(margins.top, "top"));
  }
  if (margins.left) {
    parts.push(serializeMeasurement(margins.left, MARGIN_LEFT));
  }
  if (margins.bottom) {
    parts.push(serializeMeasurement(margins.bottom, "bottom"));
  }
  if (margins.right) {
    parts.push(serializeMeasurement(margins.right, MARGIN_RIGHT));
  }
  if (parts.length === 0) {
    return "";
  }
  return `<w:${elementName}>${parts.join("")}</w:${elementName}>`;
}
function serializeShading(shading) {
  if (!shading) {
    return "";
  }
  const attrs = [];
  if (shading.pattern) {
    attrs.push(`w:val="${escapeXmlAttribute(shading.pattern)}"`);
  } else {
    attrs.push('w:val="clear"');
  }
  if (shading.color?.rgb && isValidHexColor(shading.color.rgb)) {
    attrs.push(`w:color="${escapeXmlAttribute(shading.color.rgb)}"`);
  } else if (shading.color?.auto) {
    attrs.push('w:color="auto"');
  }
  if (shading.color?.themeColor) {
    attrs.push(`w:themeColor="${escapeXmlAttribute(themeColorToken(shading.color.themeColor))}"`);
  }
  if (shading.color?.themeTint) {
    attrs.push(`w:themeTint="${escapeXmlAttribute(shading.color.themeTint)}"`);
  }
  if (shading.color?.themeShade) {
    attrs.push(`w:themeShade="${escapeXmlAttribute(shading.color.themeShade)}"`);
  }
  if (shading.fill?.rgb && isValidHexColor(shading.fill.rgb)) {
    attrs.push(`w:fill="${escapeXmlAttribute(shading.fill.rgb)}"`);
  } else if (shading.fill?.auto) {
    attrs.push('w:fill="auto"');
  }
  if (shading.fill?.themeColor) {
    attrs.push(`w:themeFill="${escapeXmlAttribute(themeColorToken(shading.fill.themeColor))}"`);
  }
  if (shading.fill?.themeTint) {
    attrs.push(`w:themeFillTint="${escapeXmlAttribute(shading.fill.themeTint)}"`);
  }
  if (shading.fill?.themeShade) {
    attrs.push(`w:themeFillShade="${escapeXmlAttribute(shading.fill.themeShade)}"`);
  }
  if (attrs.length === 0) {
    return "";
  }
  return `<w:shd ${attrs.join(" ")}/>`;
}
function serializeTableLook(look) {
  if (!look) {
    return "";
  }
  const attrs = [];
  if (look.val !== undefined) {
    attrs.push(`w:val="${escapeXmlAttribute(look.val)}"`);
  }
  for (const flag of TABLE_LOOK_FLAGS) {
    const stated = look[flag];
    if (stated !== undefined) {
      attrs.push(`w:${flag}="${stated ? "1" : "0"}"`);
    }
  }
  if (attrs.length === 0) {
    return "";
  }
  return `<w:tblLook ${attrs.join(" ")}/>`;
}
function serializeFloatingTableProperties(floating) {
  if (!floating) {
    return "";
  }
  const attrs = [];
  if (floating.horzAnchor) {
    attrs.push(`w:horzAnchor="${floating.horzAnchor}"`);
  }
  if (floating.vertAnchor) {
    attrs.push(`w:vertAnchor="${floating.vertAnchor}"`);
  }
  if (floating.tblpX !== undefined) {
    attrs.push(`w:tblpX="${intAttr(floating.tblpX)}"`);
  }
  if (floating.tblpXSpec) {
    attrs.push(`w:tblpXSpec="${floating.tblpXSpec}"`);
  }
  if (floating.tblpY !== undefined) {
    attrs.push(`w:tblpY="${intAttr(floating.tblpY)}"`);
  }
  if (floating.tblpYSpec) {
    attrs.push(`w:tblpYSpec="${floating.tblpYSpec}"`);
  }
  if (floating.topFromText !== undefined) {
    attrs.push(`w:topFromText="${intAttr(floating.topFromText)}"`);
  }
  if (floating.bottomFromText !== undefined) {
    attrs.push(`w:bottomFromText="${intAttr(floating.bottomFromText)}"`);
  }
  if (floating.leftFromText !== undefined) {
    attrs.push(`w:leftFromText="${intAttr(floating.leftFromText)}"`);
  }
  if (floating.rightFromText !== undefined) {
    attrs.push(`w:rightFromText="${intAttr(floating.rightFromText)}"`);
  }
  if (attrs.length === 0) {
    return "";
  }
  return `<w:tblpPr ${attrs.join(" ")}/>`;
}
var tagWithVal = (name, value) => value === undefined ? "" : `<w:${name} w:val="${escapeXmlAttribute(value)}"/>`;
var numberTag = (name, value) => value === undefined ? "" : `<w:${name} w:val="${intAttr(value)}"/>`;
function serializeTableFormatting(formatting, propertyChanges) {
  const tableSource = verifiedSourceXml(formatting, parseTableProperties);
  if (tableSource !== null) {
    return withRevisionChildren(tableSource, (propertyChanges ?? []).map((change) => serializeTablePropertyChange(change)));
  }
  const parts = serializeSequenceChildren({
    container: "table-properties",
    modelled: [
      [
        "tblStyle",
        formatting?.styleId ? tagWithVal("tblStyle", formatting.styleId) : ""
      ],
      ["tblpPr", serializeFloatingTableProperties(formatting?.floating)],
      [
        "tblOverlap",
        formatting?.overlap ? `<w:tblOverlap w:val="${formatting.overlap}"/>` : ""
      ],
      ["bidiVisual", serializeOnOffElement(formatting?.bidi, "bidiVisual")],
      [
        "tblStyleRowBandSize",
        numberTag("tblStyleRowBandSize", formatting?.rowBandSize)
      ],
      [
        "tblStyleColBandSize",
        numberTag("tblStyleColBandSize", formatting?.columnBandSize)
      ],
      ["tblW", serializeMeasurement(formatting?.width, "tblW")],
      [
        "jc",
        formatting?.justification ? `<w:jc w:val="${formatting.justification}"/>` : ""
      ],
      [
        "tblCellSpacing",
        serializeMeasurement(formatting?.cellSpacing, "tblCellSpacing")
      ],
      ["tblInd", serializeMeasurement(formatting?.indent, "tblInd")],
      ["tblBorders", serializeTableBorders(formatting?.borders, "tblBorders")],
      ["shd", serializeShading(formatting?.shading)],
      [
        "tblLayout",
        formatting?.layout ? `<w:tblLayout w:type="${formatting.layout}"/>` : ""
      ],
      [
        "tblCellMar",
        serializeCellMargins(formatting?.cellMargins, "tblCellMar")
      ],
      ["tblLook", serializeTableLook(formatting?.look)],
      ["tblCaption", tagWithVal("tblCaption", formatting?.caption)],
      ["tblDescription", tagWithVal("tblDescription", formatting?.description)],
      [
        "tblPrChange",
        (propertyChanges ?? []).map((change) => serializeTablePropertyChange(change)).join("")
      ]
    ],
    preserved: formatting?.preserved
  });
  if (parts.length === 0) {
    return "";
  }
  return `<w:tblPr>${parts.join("")}</w:tblPr>`;
}
function extractTblPrInner(tblPrXml) {
  if (!tblPrXml.startsWith("<w:tblPr>") || !tblPrXml.endsWith("</w:tblPr>")) {
    return "";
  }
  return tblPrXml.slice("<w:tblPr>".length, -"</w:tblPr>".length);
}
function serializeTablePropertyChange(change) {
  const attrs = serializeTrackedChangeAttributes(change.info);
  const previousTblPrXml = serializeTableFormatting(change.previousFormatting) || "<w:tblPr/>";
  const previousTblPrInner = extractTblPrInner(previousTblPrXml);
  const normalizedPreviousTblPr = previousTblPrInner.length > 0 ? `<w:tblPr>${previousTblPrInner}</w:tblPr>` : "<w:tblPr/>";
  return `<w:tblPrChange ${attrs}>${normalizedPreviousTblPr}</w:tblPrChange>`;
}
function serializeTablePropertyExceptions(exceptions, propertyChanges) {
  if (exceptions === undefined && (propertyChanges ?? []).length === 0) {
    return "";
  }
  const exceptionSource = verifiedSourceXml(exceptions, parseTablePropertyExceptions);
  if (exceptionSource !== null) {
    return withRevisionChildren(exceptionSource, (propertyChanges ?? []).map((change) => serializeTablePropertyExceptionChange(change)));
  }
  const parts = serializeSequenceChildren({
    container: "table-property-exceptions",
    modelled: [
      ["tblW", serializeMeasurement(exceptions?.width, "tblW")],
      [
        "jc",
        exceptions?.justification ? `<w:jc w:val="${exceptions.justification}"/>` : ""
      ],
      [
        "tblCellSpacing",
        serializeMeasurement(exceptions?.cellSpacing, "tblCellSpacing")
      ],
      ["tblInd", serializeMeasurement(exceptions?.indent, "tblInd")],
      ["tblBorders", serializeTableBorders(exceptions?.borders, "tblBorders")],
      ["shd", serializeShading(exceptions?.shading)],
      [
        "tblLayout",
        exceptions?.layout ? `<w:tblLayout w:type="${exceptions.layout}"/>` : ""
      ],
      [
        "tblCellMar",
        serializeCellMargins(exceptions?.cellMargins, "tblCellMar")
      ],
      ["tblLook", serializeTableLook(exceptions?.look)],
      [
        "tblPrExChange",
        (propertyChanges ?? []).map((change) => serializeTablePropertyExceptionChange(change)).join("")
      ]
    ],
    preserved: exceptions?.preserved
  });
  return parts.length === 0 ? "<w:tblPrEx/>" : `<w:tblPrEx>${parts.join("")}</w:tblPrEx>`;
}
function serializeTablePropertyExceptionChange(change) {
  const attrs = serializeTrackedChangeAttributes(change.info);
  const previous = serializeTablePropertyExceptions(change.previousFormatting) || "<w:tblPrEx/>";
  return `<w:tblPrExChange ${attrs}>${previous}</w:tblPrExChange>`;
}
var serializeRowHeight = (formatting) => {
  if (!formatting?.height) {
    return "";
  }
  const attrs = [`w:val="${intAttr(formatting.height.value)}"`];
  if (formatting.heightRule) {
    attrs.push(`w:hRule="${formatting.heightRule}"`);
  }
  return `<w:trHeight ${attrs.join(" ")}/>`;
};
function serializeTableRowFormatting(formatting, propertyChanges, structuralChange) {
  const rowStructuralChange = rowStructuralChangeXml(structuralChange);
  const rowSource = verifiedSourceXml(formatting, parseTableRowProperties);
  if (rowSource !== null) {
    return withRevisionChildren(rowSource, [
      ...rowStructuralChange ? [rowStructuralChange.xml] : [],
      ...(propertyChanges ?? []).map((change) => serializeTableRowPropertyChange(change))
    ]);
  }
  const parts = serializeSequenceChildren({
    container: "row-properties",
    modelled: [
      [
        "cnfStyle",
        serializeConditionalFormatStyle(formatting?.conditionalFormat)
      ],
      [
        "gridBefore",
        formatting?.gridBefore ? `<w:gridBefore w:val="${intAttr(formatting.gridBefore)}"/>` : ""
      ],
      [
        "gridAfter",
        formatting?.gridAfter ? `<w:gridAfter w:val="${intAttr(formatting.gridAfter)}"/>` : ""
      ],
      ["wBefore", serializeMeasurement(formatting?.widthBefore, "wBefore")],
      ["wAfter", serializeMeasurement(formatting?.widthAfter, "wAfter")],
      ["cantSplit", serializeOnOffElement(formatting?.cantSplit, "cantSplit")],
      ["trHeight", serializeRowHeight(formatting)],
      ["tblHeader", serializeOnOffElement(formatting?.header, "tblHeader")],
      [
        "jc",
        formatting?.justification ? `<w:jc w:val="${formatting.justification}"/>` : ""
      ],
      ["hidden", serializeOnOffElement(formatting?.hidden, "hidden")],
      structuralChangeEntry("ins", rowStructuralChange),
      structuralChangeEntry("del", rowStructuralChange),
      [
        "trPrChange",
        (propertyChanges ?? []).map((change) => serializeTableRowPropertyChange(change)).join("")
      ]
    ],
    preserved: formatting?.preserved
  });
  if (parts.length === 0) {
    return formatting === undefined ? "" : "<w:trPr/>";
  }
  return `<w:trPr>${parts.join("")}</w:trPr>`;
}
function extractTrPrInner(trPrXml) {
  if (!trPrXml.startsWith("<w:trPr>") || !trPrXml.endsWith("</w:trPr>")) {
    return "";
  }
  return trPrXml.slice("<w:trPr>".length, -"</w:trPr>".length);
}
function serializeTableRowPropertyChange(change) {
  const attrs = serializeTrackedChangeAttributes(change.info);
  const previousTrPrXml = serializeTableRowFormatting(change.previousFormatting) || "<w:trPr/>";
  const previousTrPrInner = extractTrPrInner(previousTrPrXml);
  const normalizedPreviousTrPr = previousTrPrInner.length > 0 ? `<w:trPr>${previousTrPrInner}</w:trPr>` : "<w:trPr/>";
  return `<w:trPrChange ${attrs}>${normalizedPreviousTrPr}</w:trPrChange>`;
}
function serializeConditionalFormatStyle(style) {
  if (!style) {
    return "";
  }
  const bits = [
    style.firstRow ? "1" : "0",
    style.lastRow ? "1" : "0",
    style.firstColumn ? "1" : "0",
    style.lastColumn ? "1" : "0",
    style.oddVBand ? "1" : "0",
    style.evenVBand ? "1" : "0",
    style.oddHBand ? "1" : "0",
    style.evenHBand ? "1" : "0",
    style.nwCell ? "1" : "0",
    style.neCell ? "1" : "0",
    style.swCell ? "1" : "0",
    style.seCell ? "1" : "0"
  ];
  const val = bits.join("");
  if (val === "000000000000") {
    return "";
  }
  return `<w:cnfStyle w:val="${val}"/>`;
}
var serializeVerticalMerge = (vMerge) => {
  if (vMerge === undefined) {
    return "";
  }
  return vMerge === "restart" ? '<w:vMerge w:val="restart"/>' : "<w:vMerge/>";
};
function serializeTableCellFormatting(formatting, propertyChanges, structuralChange) {
  const cellStructuralChange = cellStructuralChangeXml(structuralChange);
  const cellSource = verifiedSourceXml(formatting, parseTableCellProperties);
  if (cellSource !== null) {
    return withRevisionChildren(cellSource, [
      ...cellStructuralChange ? [cellStructuralChange.xml] : [],
      ...(propertyChanges ?? []).map((change) => serializeTableCellPropertyChange(change))
    ]);
  }
  const parts = serializeSequenceChildren({
    container: "cell-properties",
    modelled: [
      [
        "cnfStyle",
        serializeConditionalFormatStyle(formatting?.conditionalFormat)
      ],
      ["tcW", serializeMeasurement(formatting?.width, "tcW")],
      [
        "gridSpan",
        formatting?.gridSpan && formatting.gridSpan > 1 ? `<w:gridSpan w:val="${intAttr(formatting.gridSpan)}"/>` : ""
      ],
      ["vMerge", serializeVerticalMerge(formatting?.vMerge)],
      ["tcBorders", serializeTableCellBorders(formatting?.borders)],
      ["shd", serializeShading(formatting?.shading)],
      ["noWrap", serializeOnOffElement(formatting?.noWrap, "noWrap")],
      ["tcMar", serializeCellMargins(formatting?.margins, "tcMar")],
      [
        "textDirection",
        formatting?.textDirection ? `<w:textDirection w:val="${formatting.textDirection}"/>` : ""
      ],
      ["tcFitText", serializeOnOffElement(formatting?.fitText, "tcFitText")],
      [
        "vAlign",
        formatting?.verticalAlign ? `<w:vAlign w:val="${formatting.verticalAlign}"/>` : ""
      ],
      ["hideMark", serializeOnOffElement(formatting?.hideMark, "hideMark")],
      structuralChangeEntry("cellIns", cellStructuralChange),
      structuralChangeEntry("cellDel", cellStructuralChange),
      structuralChangeEntry("cellMerge", cellStructuralChange),
      [
        "tcPrChange",
        (propertyChanges ?? []).map((change) => serializeTableCellPropertyChange(change)).join("")
      ]
    ],
    preserved: formatting?.preserved
  });
  if (parts.length === 0) {
    return formatting === undefined ? "" : "<w:tcPr/>";
  }
  return `<w:tcPr>${parts.join("")}</w:tcPr>`;
}
function extractTcPrInner(tcPrXml) {
  if (!tcPrXml.startsWith("<w:tcPr>") || !tcPrXml.endsWith("</w:tcPr>")) {
    return "";
  }
  return tcPrXml.slice("<w:tcPr>".length, -"</w:tcPr>".length);
}
function serializeTableCellPropertyChange(change) {
  const attrs = serializeTrackedChangeAttributes(change.info);
  const previousTcPrXml = serializeTableCellFormatting(change.previousFormatting, undefined, change.previousStructuralChange) || "<w:tcPr/>";
  const previousTcPrInner = extractTcPrInner(previousTcPrXml);
  const normalizedPreviousTcPr = previousTcPrInner.length > 0 ? `<w:tcPr>${previousTcPrInner}</w:tcPr>` : "<w:tcPr/>";
  return `<w:tcPrChange ${attrs}>${normalizedPreviousTcPr}</w:tcPrChange>`;
}
function serializeTableGrid(table) {
  const columnWidths = table.columnWidths;
  const gridSourceXml = table.formatting?.gridSourceXml;
  if (gridSourceXml !== undefined) {
    const element = parseXml(gridSourceXml, OOXML_NAMESPACE_SCOPE).elements?.[0] ?? null;
    const declared = element === null ? 0 : findChildren(element, "w", "gridCol").length;
    const parsedWidths = parseTableGridWidthFields(element);
    if (canonicalJson(parsedWidths.columnWidths) === canonicalJson(columnWidths) && canonicalJson(parsedWidths.omittedColumnWidthIndices) === canonicalJson(table.omittedColumnWidthIndices) && declared === liveGridColumnCount(table) && canonicalJson(element === null ? undefined : parseTableGridChange(element)) === canonicalJson(table.formatting?.gridChange)) {
      return gridSourceXml;
    }
  }
  return modelTableGrid(table);
}
var tableCarrierKey = (carrier) => carrier.type === "customXml" ? `customXml:${String(carrier.wrapper.id)}` : `sdt:${canonicalJson(carrier.properties)}`;
var serializeTableCarriers = (children, depth = 0) => {
  const parts = [];
  let index = 0;
  while (index < children.length) {
    const child = children[index];
    if (!child)
      break;
    const carrier = child.carriers[depth];
    if (!carrier) {
      parts.push(child.xml);
      index += 1;
      continue;
    }
    const carrierKey = tableCarrierKey(carrier);
    let end = index + 1;
    while (end < children.length) {
      const next = children[end]?.carriers[depth];
      const nextKey = next ? tableCarrierKey(next) : undefined;
      if (nextKey !== carrierKey)
        break;
      end += 1;
    }
    const inner = serializeTableCarriers(children.slice(index, end), depth + 1);
    if (carrier.type === "customXml") {
      parts.push(`${carrier.wrapper.openingXml}${inner}${carrier.wrapper.closingXml}`);
    } else {
      parts.push(serializeSdtWrapper(carrier.properties, inner));
    }
    index = end;
  }
  return parts.join("");
};
var carriersFor = (value) => value.carrierStack ?? [
  ...(value.contentControls ?? []).map((properties) => ({
    type: "sdt",
    properties
  }))
];
var preservedChild = (xml, child) => ({
  carriers: carriersFor(child),
  xml
});
function serializeCellContent(content, serializeParagraph) {
  const serializeCellBlock = (block) => {
    switch (block.type) {
      case "paragraph":
        return serializeParagraph(block);
      case "table":
        return serializeTable(block, serializeParagraph);
      case "blockSdt":
        return serializeBlockSdt(block, serializeCellBlock);
      case "blockCustomXml":
        return serializeBlockCustomXml(block, serializeCellBlock);
      case "preservedBlock":
        return block.xml;
      case "bookmarkStart":
      case "bookmarkEnd":
        return serializeBookmarkMarker(block);
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return serializeMoveRangeMarker(block);
      case "commentRangeStart":
      case "commentRangeEnd":
        return serializeCommentRangeMarker(block);
      default: {
        const unreachable = block;
        return unreachable;
      }
    }
  };
  const parts = content.map(serializeCellBlock);
  if (parts.length === 0) {
    parts.push("<w:p/>");
  }
  return parts.join("");
}
function serializeTableCell(cell, serializeParagraph) {
  const parts = [];
  const id = cell.id === undefined ? "" : ` w:id="${escapeXmlAttribute(cell.id)}"`;
  const tcPrXml = serializeTableCellFormatting(cell.formatting, cell.propertyChanges, cell.structuralChange);
  if (tcPrXml) {
    parts.push(tcPrXml);
  }
  parts.push(serializeCellContent(cell.content, serializeParagraph));
  return `<w:tc${id}>${parts.join("")}</w:tc>`;
}
var positionedChildren = ({
  preserved,
  bookmarks,
  moveRangeMarkers
}) => {
  if ((bookmarks?.length ?? 0) === 0 && (moveRangeMarkers?.length ?? 0) === 0) {
    return preserved;
  }
  const children = [...preserved?.children ?? []];
  for (const { index, sourceOrder, marker, contentControls, carrierStack } of [
    ...bookmarks ?? [],
    ...moveRangeMarkers ?? []
  ]) {
    const xml = marker.type === "bookmarkStart" || marker.type === "bookmarkEnd" ? serializeBookmarkMarker(marker) : serializeMoveRangeMarker(marker);
    children.push({
      index,
      xml,
      ...sourceOrder === undefined ? {} : { sourceOrder },
      ...contentControls === undefined ? {} : { contentControls },
      ...carrierStack === undefined ? {} : { carrierStack }
    });
  }
  children.sort((a, b) => (a.sourceOrder ?? Number.MAX_SAFE_INTEGER) - (b.sourceOrder ?? Number.MAX_SAFE_INTEGER));
  return { children };
};
function serializeTableRow(row, serializeParagraph) {
  const parts = [];
  const tblPrExXml = serializeTablePropertyExceptions(row.tablePropertyExceptions, row.tablePropertyExceptionChanges);
  if (tblPrExXml) {
    parts.push(tblPrExXml);
  }
  const trPrXml = serializeTableRowFormatting(row.formatting, row.propertyChanges, row.structuralChange);
  if (trPrXml) {
    parts.push(trPrXml);
  }
  parts.push(serializeTableCarriers(withPreservedChildren(row.cells.map((cell) => ({
    carriers: carriersFor(cell),
    xml: serializeTableCell(cell, serializeParagraph)
  })), positionedChildren(row), preservedChild), 0));
  const attrs = serializePreservedAttributes(serializeEmptyRowProperties(row), row.preservedAttributes);
  return `<w:tr${attrs.length > 0 ? ` ${attrs.join(" ")}` : ""}>${parts.join("")}</w:tr>`;
}
function serializeTable(table, serializeParagraph) {
  const tblPrXml = serializeTableFormatting(table.formatting, table.propertyChanges) || "<w:tblPr/>";
  const parts = [
    tblPrXml,
    serializeTableGrid(table),
    serializeTableCarriers(withPreservedChildren(table.rows.map((row) => ({
      carriers: carriersFor(row),
      xml: serializeTableRow(row, serializeParagraph)
    })), positionedChildren(table), preservedChild), 0)
  ];
  return `<w:tbl>${parts.join("")}</w:tbl>`;
}
function serializeTables(tables, serializeParagraph) {
  return tables.map((table) => serializeTable(table, serializeParagraph)).join("");
}
function hasTableRows(table) {
  return table.rows.length > 0;
}
function hasTableFormatting(table) {
  return table.formatting !== undefined && Object.keys(table.formatting).length > 0;
}
function hasRowCells(row) {
  return row.cells.length > 0;
}
function hasRowFormatting(row) {
  return row.formatting !== undefined && Object.keys(row.formatting).length > 0;
}
function hasCellContent(cell) {
  return cell.content.length > 0;
}
function hasCellFormatting(cell) {
  return cell.formatting !== undefined && Object.keys(cell.formatting).length > 0;
}
function getTableColumnCount(table) {
  if (table.columnWidths && table.columnWidths.length > 0) {
    return table.columnWidths.length;
  }
  if (table.rows.length === 0) {
    return 0;
  }
  return table.rows[0].cells.reduce((count, cell) => count + (cell.formatting?.gridSpan ?? 1), 0);
}
function getTableRowCount(table) {
  return table.rows.length;
}
function createEmptyTable(rows = 1, cols = 1) {
  const tableRows = [];
  for (let r = 0;r < rows; r++) {
    const cells = [];
    for (let c = 0;c < cols; c++) {
      cells.push({
        type: "tableCell",
        content: [{ type: "paragraph", content: [] }]
      });
    }
    tableRows.push({
      type: "tableRow",
      cells
    });
  }
  return {
    type: "table",
    rows: tableRows
  };
}
function createTextCell(text, formatting) {
  return {
    type: "tableCell",
    ...formatting !== undefined ? { formatting } : {},
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "run",
            content: [{ type: "text", text }]
          }
        ]
      }
    ]
  };
}
export {
  createEmptyTable,
  createTextCell,
  getTableColumnCount,
  getTableRowCount,
  hasCellContent,
  hasCellFormatting,
  hasRowCells,
  hasRowFormatting,
  hasTableFormatting,
  hasTableRows,
  serializeCellContent,
  serializeTable,
  serializeTableCell,
  serializeTableCellFormatting,
  serializeTableFormatting,
  serializeTableRow,
  serializeTableRowFormatting,
  serializeTables
};
