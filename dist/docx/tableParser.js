// src/docx/tableParser.ts
import {
  activeNestedTableRevisionHandoffs,
  PARSE_WARNING_CODES,
  tableColumnWidthFields
} from "@stll/docx-core/model";
import {
  attributeRemainder,
  NO_MODELLED_ATTRIBUTES
} from "./attributeRemainder.js";
import { blockCustomXmlShell } from "./blockCustomXmlShell.js";
import { parseBookmarkEnd, parseBookmarkStart } from "./bookmarkParser.js";
import { parseBorderSpec } from "./borderParser.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  keptUnless,
  ownedElsewhere,
  sequencePositions,
  withPreservedChildren
} from "./containerChildren.js";
import { withCustomXmlMarkupRevisions } from "./customXmlMarkupRevisions.js";
import {
  BLOCK_COMMENT_RANGE_MARKER_HANDLERS,
  BLOCK_MOVE_RANGE_MARKER_HANDLERS,
  parseNativeMoveRange
} from "./markupRangeMarker.js";
import { parseParagraph } from "./paragraphParser.js";
import { enrichParagraphTextBoxes } from "./paragraphTextBoxEnrichment.js";
import {
  FloatingTableXSpecSchema,
  FloatingTableYSpecSchema,
  narrowEnum,
  TableAlignmentSchema,
  TextDirectionSchema
} from "./parserEnums.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { parseTableGeometryChange } from "./reviewResolutionProvenance.js";
import { captureSdtSiblingMarkers, parseSdtProperties } from "./sdtProperties.js";
import { parseShading } from "./shadingParser.js";
import { findChildAnySpelling } from "./strictNames.js";
import { liveGridColumnCount, modelTableGrid } from "./tableGridXml.js";
import { TABLE_LOOK_FLAGS } from "./tableLook.js";
import {
  isEmptyRowPropertiesAttribute,
  retainsEmptyRowProperties
} from "./tableRowPropertyPresence.js";
import {
  parsePropertyChangeInfo,
  parseTrackedChangeInfo
} from "./trackedChangeInfo.js";
import {
  percentageSpelling,
  transitionalSlotEncoding
} from "./transitionalSpelling.js";
import { readUnnamedParagraphId } from "./unnamedParagraphIds.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  cloneElement,
  findChild,
  findChildren,
  findWordprocessingChild,
  getAttribute,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  mergeXmlnsDeclarations,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffAttribute,
  parseTableMeasurementValue,
  selectAlternateContentBranch,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var MAX_TABLE_COLUMNS = 63;
function parseTableMeasurement(element) {
  if (!element) {
    return;
  }
  const declared = getAttribute(element, "w", "type");
  const declaredType = declared === "auto" || declared === "dxa" || declared === "nil" || declared === "pct" ? declared : undefined;
  const type = tableWidthType(element, declaredType);
  return { value: parseTableMeasurementValue(element, type) ?? 0, type };
}
var tableWidthType = (element, declared) => {
  if (declared === "auto" || declared === "nil") {
    return declared;
  }
  const raw = getAttribute(element, "w", "w");
  const spelledAsPercent = raw !== null && percentageSpelling(raw) !== undefined;
  const slotTakesPercent = transitionalSlotEncoding(element.namespaceUri, getLocalName(element.name), "w")?.percent !== undefined;
  if (spelledAsPercent && slotTakesPercent) {
    return "pct";
  }
  return declared ?? "dxa";
};
function parseWidth(element) {
  return parseTableMeasurement(element);
}
function parseTableBorders(bordersElement) {
  if (!bordersElement) {
    return;
  }
  const borders = {};
  const top = parseBorderSpec(findChild(bordersElement, "w", "top"));
  if (top) {
    borders.top = top;
  }
  const bottom = parseBorderSpec(findChild(bordersElement, "w", "bottom"));
  if (bottom) {
    borders.bottom = bottom;
  }
  const left = parseBorderSpec(findChildAnySpelling(bordersElement, "CT_Border left"));
  if (left) {
    borders.left = left;
  }
  const right = parseBorderSpec(findChildAnySpelling(bordersElement, "CT_Border right"));
  if (right) {
    borders.right = right;
  }
  const insideH = parseBorderSpec(findChild(bordersElement, "w", "insideH"));
  if (insideH) {
    borders.insideH = insideH;
  }
  const insideV = parseBorderSpec(findChild(bordersElement, "w", "insideV"));
  if (insideV) {
    borders.insideV = insideV;
  }
  if (Object.keys(borders).length === 0) {
    return;
  }
  return borders;
}
function parseTableCellBorders(bordersElement) {
  if (!bordersElement) {
    return;
  }
  const borders = { ...parseTableBorders(bordersElement) };
  const topLeftToBottomRight = parseBorderSpec(findChild(bordersElement, "w", "tl2br"));
  if (topLeftToBottomRight) {
    borders.topLeftToBottomRight = topLeftToBottomRight;
  }
  const topRightToBottomLeft = parseBorderSpec(findChild(bordersElement, "w", "tr2bl"));
  if (topRightToBottomLeft) {
    borders.topRightToBottomLeft = topRightToBottomLeft;
  }
  return Object.keys(borders).length > 0 ? borders : undefined;
}
function parseCellMargins(marginsElement) {
  if (!marginsElement) {
    return;
  }
  const margins = {};
  const top = parseWidth(findChild(marginsElement, "w", "top"));
  if (top) {
    margins.top = top;
  }
  const bottom = parseWidth(findChild(marginsElement, "w", "bottom"));
  if (bottom) {
    margins.bottom = bottom;
  }
  const left = parseWidth(findChildAnySpelling(marginsElement, "CT_TblWidth left"));
  if (left) {
    margins.left = left;
  }
  const right = parseWidth(findChildAnySpelling(marginsElement, "CT_TblWidth right"));
  if (right) {
    margins.right = right;
  }
  if (Object.keys(margins).length === 0) {
    return;
  }
  return margins;
}
function parseTableLook(lookElement) {
  if (!lookElement) {
    return;
  }
  const look = {};
  const val = getAttribute(lookElement, "w", "val");
  if (val !== null && val !== "") {
    look.val = val;
  }
  for (const flag of TABLE_LOOK_FLAGS) {
    const stated = parseOnOffAttribute(lookElement, "w", flag);
    if (stated !== undefined) {
      look[flag] = stated;
    }
  }
  if (Object.keys(look).length === 0) {
    return;
  }
  return look;
}
function parseFloatingTableProperties(tblpPrElement) {
  if (!tblpPrElement) {
    return;
  }
  const floating = {};
  const horzAnchor = getAttribute(tblpPrElement, "w", "horzAnchor");
  if (horzAnchor === "margin" || horzAnchor === "page" || horzAnchor === "text") {
    floating.horzAnchor = horzAnchor;
  }
  const vertAnchor = getAttribute(tblpPrElement, "w", "vertAnchor");
  if (vertAnchor === "margin" || vertAnchor === "page" || vertAnchor === "text") {
    floating.vertAnchor = vertAnchor;
  }
  const tblpX = parseNumericAttribute(tblpPrElement, "w", "tblpX");
  if (tblpX !== undefined) {
    floating.tblpX = tblpX;
  }
  const tblpXSpec = narrowEnum(getAttribute(tblpPrElement, "w", "tblpXSpec"), FloatingTableXSpecSchema);
  if (tblpXSpec) {
    floating.tblpXSpec = tblpXSpec;
  }
  const tblpY = parseNumericAttribute(tblpPrElement, "w", "tblpY");
  if (tblpY !== undefined) {
    floating.tblpY = tblpY;
  }
  const tblpYSpec = narrowEnum(getAttribute(tblpPrElement, "w", "tblpYSpec"), FloatingTableYSpecSchema);
  if (tblpYSpec) {
    floating.tblpYSpec = tblpYSpec;
  }
  const topFromText = parseNumericAttribute(tblpPrElement, "w", "topFromText");
  if (topFromText !== undefined) {
    floating.topFromText = topFromText;
  }
  const bottomFromText = parseNumericAttribute(tblpPrElement, "w", "bottomFromText");
  if (bottomFromText !== undefined) {
    floating.bottomFromText = bottomFromText;
  }
  const leftFromText = parseNumericAttribute(tblpPrElement, "w", "leftFromText");
  if (leftFromText !== undefined) {
    floating.leftFromText = leftFromText;
  }
  const rightFromText = parseNumericAttribute(tblpPrElement, "w", "rightFromText");
  if (rightFromText !== undefined) {
    floating.rightFromText = rightFromText;
  }
  if (Object.keys(floating).length === 0) {
    return;
  }
  return floating;
}
var REVISION_PROPERTY_CHILDREN = new Set([
  "tblPrChange",
  "tblPrExChange",
  "trPrChange",
  "tcPrChange",
  "ins",
  "del",
  "cellIns",
  "cellDel",
  "cellMerge"
]);
var withSourceXml = (formatting, element) => ({
  ...formatting,
  sourceXml: captureVerbatimXml(cloneElement(element, {
    elements: (element.elements ?? []).filter((child) => !REVISION_PROPERTY_CHILDREN.has(getLocalName(child.name)))
  }))
});
var SHARED_TABLE_PROPERTY_HANDLERS = {
  tblW: (child, formatting) => {
    const width = parseWidth(child);
    if (width) {
      formatting.width = width;
    }
    return keptUnless(width !== undefined);
  },
  jc: (child, formatting) => {
    const justification = narrowEnum(getAttribute(child, "w", "val"), TableAlignmentSchema);
    if (justification !== undefined) {
      formatting.justification = justification;
    }
    return keptUnless(justification !== undefined);
  },
  tblCellSpacing: (child, formatting) => {
    const cellSpacing = parseWidth(child);
    if (cellSpacing) {
      formatting.cellSpacing = cellSpacing;
    }
    return keptUnless(cellSpacing !== undefined);
  },
  tblInd: (child, formatting) => {
    const indent = parseWidth(child);
    if (indent) {
      formatting.indent = indent;
    }
    return keptUnless(indent !== undefined);
  },
  tblBorders: (child, formatting) => {
    const borders = parseTableBorders(child);
    if (borders) {
      formatting.borders = borders;
    }
    return keptUnless(borders !== undefined);
  },
  shd: (child, formatting) => {
    const shading = parseShading(child);
    if (shading) {
      formatting.shading = shading;
    }
    return keptUnless(shading !== undefined);
  },
  tblLayout: (child, formatting) => {
    const layout = getAttribute(child, "w", "type");
    if (layout === "fixed" || layout === "autofit") {
      formatting.layout = layout;
      return;
    }
    return CAPTURE;
  },
  tblCellMar: (child, formatting) => {
    const cellMargins = parseCellMargins(child);
    if (cellMargins) {
      formatting.cellMargins = cellMargins;
    }
    return keptUnless(cellMargins !== undefined);
  },
  tblLook: (child, formatting) => {
    const look = parseTableLook(child);
    if (look) {
      formatting.look = look;
    }
    return keptUnless(look !== undefined);
  }
};
var TABLE_PROPERTY_CHANGE_OWNER = ownedElsewhere({
  container: "table-properties",
  child: "tblPrChange",
  reader: "tableParser#parseTable"
});
var TABLE_PROPERTY_EXCEPTION_CHANGE_OWNER = ownedElsewhere({
  container: "table-property-exceptions",
  child: "tblPrExChange",
  reader: "tableParser#parseTableRow"
});
var CELL_PROPERTIES_OWNER = ownedElsewhere({
  container: "block-content",
  child: "tcPr",
  reader: "tableParser#parseTableCell"
});
var ROW_INSERTION_OWNER = ownedElsewhere({
  container: "row-properties",
  child: "ins",
  reader: "tableParser#parseTableRow"
});
var ROW_DELETION_OWNER = ownedElsewhere({
  container: "row-properties",
  child: "del",
  reader: "tableParser#parseTableRow"
});
var ROW_PROPERTY_CHANGE_OWNER = ownedElsewhere({
  container: "row-properties",
  child: "trPrChange",
  reader: "tableParser#parseTableRow"
});
var CELL_INSERTION_OWNER = ownedElsewhere({
  container: "cell-properties",
  child: "cellIns",
  reader: "tableParser#parseTableCell"
});
var CELL_DELETION_OWNER = ownedElsewhere({
  container: "cell-properties",
  child: "cellDel",
  reader: "tableParser#parseTableCell"
});
var CELL_MERGE_OWNER = ownedElsewhere({
  container: "cell-properties",
  child: "cellMerge",
  reader: "tableParser#parseTableCell"
});
var CELL_PROPERTY_CHANGE_OWNER = ownedElsewhere({
  container: "cell-properties",
  child: "tcPrChange",
  reader: "tableParser#parseTableCell"
});
var ROW_CHILD_OWNERS = {
  trPr: ownedElsewhere({
    container: "row-content",
    child: "trPr",
    reader: "tableParser#parseTableRowProperties"
  }),
  tblPrEx: ownedElsewhere({
    container: "row-content",
    child: "tblPrEx",
    reader: "tableParser#parseTablePropertyExceptions"
  })
};
var TABLE_CHILD_OWNERS = {
  tblPr: ownedElsewhere({
    container: "table-content",
    child: "tblPr",
    reader: "tableParser#parseTableProperties"
  }),
  tblGrid: ownedElsewhere({
    container: "table-content",
    child: "tblGrid",
    reader: "tableParser#parseTableGrid"
  })
};
var TABLE_PROPERTY_HANDLERS = {
  ...SHARED_TABLE_PROPERTY_HANDLERS,
  tblStyle: (child, formatting) => {
    const styleId = getAttribute(child, "w", "val");
    if (styleId) {
      formatting.styleId = styleId;
    }
    return keptUnless(Boolean(styleId));
  },
  tblpPr: (child, formatting) => {
    const floating = parseFloatingTableProperties(child);
    if (floating) {
      formatting.floating = floating;
    }
    return keptUnless(floating !== undefined);
  },
  tblOverlap: (child, formatting) => {
    const overlap = getAttribute(child, "w", "val");
    if (overlap === "never" || overlap === "overlap") {
      formatting.overlap = overlap;
      return;
    }
    return CAPTURE;
  },
  bidiVisual: (child, formatting) => {
    formatting.bidi = parseBooleanElement(child);
  },
  tblStyleRowBandSize: (child, formatting) => {
    const size = parseNumericAttribute(child, "w", "val");
    if (size !== undefined) {
      formatting.rowBandSize = size;
    }
    return keptUnless(size !== undefined);
  },
  tblStyleColBandSize: (child, formatting) => {
    const size = parseNumericAttribute(child, "w", "val");
    if (size !== undefined) {
      formatting.columnBandSize = size;
    }
    return keptUnless(size !== undefined);
  },
  tblCaption: (child, formatting) => {
    const caption = getAttribute(child, "w", "val");
    if (caption !== null) {
      formatting.caption = caption;
    }
    return keptUnless(caption !== null);
  },
  tblDescription: (child, formatting) => {
    const description = getAttribute(child, "w", "val");
    if (description !== null) {
      formatting.description = description;
    }
    return keptUnless(description !== null);
  },
  tblPrChange: TABLE_PROPERTY_CHANGE_OWNER
};
function parseTableProperties(tblPrElement) {
  if (!tblPrElement) {
    return;
  }
  const formatting = {};
  const preserved = dispatchChildrenWithContext({
    element: tblPrElement,
    container: "table-properties",
    handlers: TABLE_PROPERTY_HANDLERS,
    capturePosition: sequencePositions("table-properties", tblPrElement),
    context: formatting
  });
  if (preserved) {
    formatting.preserved = preserved;
  }
  if (Object.keys(formatting).length === 0) {
    return;
  }
  return withSourceXml(formatting, tblPrElement);
}
function parseTablePropertyChanges(tblPrElement, currentFormatting) {
  if (!tblPrElement) {
    return;
  }
  const changes = findChildren(tblPrElement, "w", "tblPrChange").map((changeElement) => {
    const previousTblPr = findChild(changeElement, "w", "tblPr");
    const change = {
      type: "tablePropertyChange",
      info: parsePropertyChangeInfo(changeElement)
    };
    const prev = parseTableProperties(previousTblPr);
    if (prev !== undefined) {
      change.previousFormatting = prev;
    }
    if (currentFormatting !== undefined) {
      change.currentFormatting = currentFormatting;
    }
    return change;
  });
  return changes.length > 0 ? changes : undefined;
}
var TABLE_PROPERTY_EXCEPTION_HANDLERS = {
  ...SHARED_TABLE_PROPERTY_HANDLERS,
  tblPrExChange: TABLE_PROPERTY_EXCEPTION_CHANGE_OWNER
};
function parseTablePropertyExceptions(tblPrExElement) {
  if (!tblPrExElement) {
    return;
  }
  const formatting = {};
  const preserved = dispatchChildrenWithContext({
    element: tblPrExElement,
    container: "table-property-exceptions",
    handlers: TABLE_PROPERTY_EXCEPTION_HANDLERS,
    capturePosition: sequencePositions("table-property-exceptions", tblPrExElement),
    context: formatting
  });
  if (preserved) {
    formatting.preserved = preserved;
  }
  return withSourceXml(formatting, tblPrExElement);
}
function parseTablePropertyExceptionChanges(tblPrExElement, currentFormatting) {
  if (!tblPrExElement) {
    return;
  }
  const changes = findChildren(tblPrExElement, "w", "tblPrExChange").map((changeElement) => {
    const change = {
      type: "tablePropertyExceptionChange",
      info: parsePropertyChangeInfo(changeElement)
    };
    const prev = parseTablePropertyExceptions(findChild(changeElement, "w", "tblPrEx"));
    if (prev !== undefined) {
      change.previousFormatting = prev;
    }
    if (currentFormatting !== undefined) {
      change.currentFormatting = currentFormatting;
    }
    return change;
  });
  return changes.length > 0 ? changes : undefined;
}
function parseTableRowPropertyChanges(trPrElement, currentFormatting) {
  if (!trPrElement) {
    return;
  }
  const changes = findChildren(trPrElement, "w", "trPrChange").map((changeElement) => {
    const previousTrPr = findChild(changeElement, "w", "trPr");
    const change = {
      type: "tableRowPropertyChange",
      info: parsePropertyChangeInfo(changeElement)
    };
    const prev = parseTableRowProperties(previousTrPr);
    if (prev !== undefined) {
      change.previousFormatting = prev;
    }
    if (currentFormatting !== undefined) {
      change.currentFormatting = currentFormatting;
    }
    return change;
  });
  return changes.length > 0 ? changes : undefined;
}
function parseTableCellPropertyChanges(tcPrElement, currentFormatting) {
  if (!tcPrElement) {
    return;
  }
  const changes = findChildren(tcPrElement, "w", "tcPrChange").map((changeElement) => {
    const previousTcPr = findChild(changeElement, "w", "tcPr");
    const change = {
      type: "tableCellPropertyChange",
      info: parsePropertyChangeInfo(changeElement)
    };
    const prev = parseTableCellProperties(previousTcPr);
    if (prev !== undefined) {
      change.previousFormatting = prev;
    }
    const previousStructuralChange = parseTableCellStructuralChange(previousTcPr);
    if (previousStructuralChange !== undefined) {
      change.previousStructuralChange = previousStructuralChange;
    }
    if (currentFormatting !== undefined) {
      change.currentFormatting = currentFormatting;
    }
    return change;
  });
  return changes.length > 0 ? changes : undefined;
}
function parseTableRowStructuralChange(trPrElement) {
  if (!trPrElement) {
    return;
  }
  const insertion = findChild(trPrElement, "w", "ins");
  if (insertion) {
    return {
      type: "tableRowInsertion",
      info: parseTrackedChangeInfo(insertion)
    };
  }
  const deletion = findChild(trPrElement, "w", "del");
  if (deletion) {
    return {
      type: "tableRowDeletion",
      info: parseTrackedChangeInfo(deletion)
    };
  }
  return;
}
function parseTableCellStructuralChange(tcPrElement) {
  if (!tcPrElement) {
    return;
  }
  const insertion = findChild(tcPrElement, "w", "cellIns");
  if (insertion) {
    return {
      type: "tableCellInsertion",
      info: parseTrackedChangeInfo(insertion)
    };
  }
  const deletion = findChild(tcPrElement, "w", "cellDel");
  if (deletion) {
    return {
      type: "tableCellDeletion",
      info: parseTrackedChangeInfo(deletion)
    };
  }
  const merge = findChild(tcPrElement, "w", "cellMerge");
  if (merge) {
    const verticalMerge = parseTableCellVerticalMergeRevisionValue(getAttribute(merge, "w", "vMerge"));
    const verticalMergeOriginal = parseTableCellVerticalMergeRevisionValue(getAttribute(merge, "w", "vMergeOrig"));
    return {
      type: "tableCellMerge",
      info: parseTrackedChangeInfo(merge),
      ...verticalMerge !== undefined ? { verticalMerge } : {},
      ...verticalMergeOriginal !== undefined ? { verticalMergeOriginal } : {}
    };
  }
  return;
}
function parseTableCellVerticalMergeRevisionValue(value) {
  if (value === "cont") {
    return "continue";
  }
  if (value === "rest") {
    return "rest";
  }
  return;
}
function isTableCellMergeRevisionValue(value) {
  return value === "continue" || value === "rest";
}
function isTableCellMergeRevisionContinuation(value) {
  return value === "continue";
}
var ROW_PROPERTY_HANDLERS = {
  cnfStyle: (child, formatting) => {
    const conditionalFormat = parseConditionalFormatStyle(child);
    if (conditionalFormat) {
      formatting.conditionalFormat = conditionalFormat;
    }
    return keptUnless(conditionalFormat !== undefined);
  },
  divId: CAPTURE,
  gridBefore: (child, formatting) => {
    const gridBefore = parseNumericAttribute(child, "w", "val");
    if (gridBefore !== undefined && gridBefore > 0) {
      formatting.gridBefore = gridBefore;
    }
    return keptUnless(gridBefore !== undefined && gridBefore > 0);
  },
  gridAfter: (child, formatting) => {
    const gridAfter = parseNumericAttribute(child, "w", "val");
    if (gridAfter !== undefined && gridAfter > 0) {
      formatting.gridAfter = gridAfter;
    }
    return keptUnless(gridAfter !== undefined && gridAfter > 0);
  },
  wBefore: (child, formatting) => {
    const widthBefore = parseTableMeasurement(child);
    if (widthBefore) {
      formatting.widthBefore = widthBefore;
    }
    return keptUnless(widthBefore !== undefined);
  },
  wAfter: (child, formatting) => {
    const widthAfter = parseTableMeasurement(child);
    if (widthAfter) {
      formatting.widthAfter = widthAfter;
    }
    return keptUnless(widthAfter !== undefined);
  },
  cantSplit: (child, formatting) => {
    formatting.cantSplit = parseBooleanElement(child);
  },
  trHeight: (child, formatting) => {
    const heightVal = parseNumericAttribute(child, "w", "val");
    if (heightVal === undefined || heightVal <= 0) {
      return CAPTURE;
    }
    formatting.height = { value: heightVal, type: "dxa" };
    const hRule = getAttribute(child, "w", "hRule");
    if (hRule === "auto" || hRule === "atLeast" || hRule === "exact") {
      formatting.heightRule = hRule;
    }
    return;
  },
  tblHeader: (child, formatting) => {
    formatting.header = parseBooleanElement(child);
  },
  tblCellSpacing: CAPTURE,
  jc: (child, formatting) => {
    const justification = narrowEnum(getAttribute(child, "w", "val"), TableAlignmentSchema);
    if (justification !== undefined) {
      formatting.justification = justification;
    }
    return keptUnless(justification !== undefined);
  },
  hidden: (child, formatting) => {
    formatting.hidden = parseBooleanElement(child);
  },
  ins: ROW_INSERTION_OWNER,
  del: ROW_DELETION_OWNER,
  trPrChange: ROW_PROPERTY_CHANGE_OWNER
};
function parseTableRowProperties(trPrElement) {
  if (!trPrElement) {
    return;
  }
  const formatting = {};
  const preserved = dispatchChildrenWithContext({
    element: trPrElement,
    container: "row-properties",
    handlers: ROW_PROPERTY_HANDLERS,
    capturePosition: sequencePositions("row-properties", trPrElement),
    context: formatting
  });
  if (preserved) {
    formatting.preserved = preserved;
  }
  const children = getChildElements(trPrElement);
  if (Object.keys(formatting).length === 0 && children.length > 0 && Object.keys(trPrElement.attributes ?? {}).every((name) => name === "xmlns" || name.startsWith("xmlns:")) && children.every((child) => WORDPROCESSINGML_NAMESPACE_URIS.has(child.namespaceUri ?? "") && REVISION_PROPERTY_CHILDREN.has(getLocalName(child.name))))
    return;
  return withSourceXml(formatting, trPrElement);
}
function parseConditionalFormatStyle(cnfElement) {
  if (!cnfElement) {
    return;
  }
  const style = {};
  if (parseOnOffAttribute(cnfElement, "w", "firstRow") === true) {
    style.firstRow = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "lastRow") === true) {
    style.lastRow = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "firstColumn") === true) {
    style.firstColumn = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "lastColumn") === true) {
    style.lastColumn = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "oddHBand") === true) {
    style.oddHBand = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "evenHBand") === true) {
    style.evenHBand = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "oddVBand") === true) {
    style.oddVBand = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "evenVBand") === true) {
    style.evenVBand = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "firstRowFirstColumn") === true) {
    style.nwCell = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "firstRowLastColumn") === true) {
    style.neCell = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "lastRowFirstColumn") === true) {
    style.swCell = true;
  }
  if (parseOnOffAttribute(cnfElement, "w", "lastRowLastColumn") === true) {
    style.seCell = true;
  }
  const val = getAttribute(cnfElement, "w", "val");
  if (val && val.length === 12) {
    if (val[0] === "1") {
      style.firstRow = true;
    }
    if (val[1] === "1") {
      style.lastRow = true;
    }
    if (val[2] === "1") {
      style.firstColumn = true;
    }
    if (val[3] === "1") {
      style.lastColumn = true;
    }
    if (val[4] === "1") {
      style.oddVBand = true;
    }
    if (val[5] === "1") {
      style.evenVBand = true;
    }
    if (val[6] === "1") {
      style.oddHBand = true;
    }
    if (val[7] === "1") {
      style.evenHBand = true;
    }
    if (val[8] === "1") {
      style.nwCell = true;
    }
    if (val[9] === "1") {
      style.neCell = true;
    }
    if (val[10] === "1") {
      style.swCell = true;
    }
    if (val[11] === "1") {
      style.seCell = true;
    }
  }
  if (Object.keys(style).length === 0) {
    return;
  }
  return style;
}
var CELL_PROPERTY_HANDLERS = {
  cnfStyle: (child, formatting) => {
    const conditionalFormat = parseConditionalFormatStyle(child);
    if (conditionalFormat) {
      formatting.conditionalFormat = conditionalFormat;
    }
    return keptUnless(conditionalFormat !== undefined);
  },
  tcW: (child, formatting) => {
    const width = parseWidth(child);
    if (width) {
      formatting.width = width;
    }
    return keptUnless(width !== undefined);
  },
  gridSpan: (child, formatting) => {
    const gridSpan = parseNumericAttribute(child, "w", "val");
    if (gridSpan !== undefined && gridSpan > 1) {
      formatting.gridSpan = Math.min(gridSpan, MAX_TABLE_COLUMNS);
      return;
    }
    return CAPTURE;
  },
  hMerge: CAPTURE,
  vMerge: (child, formatting) => {
    formatting.vMerge = getAttribute(child, "w", "val") === "restart" ? "restart" : "continue";
  },
  tcBorders: (child, formatting) => {
    const borders = parseTableCellBorders(child);
    if (borders) {
      formatting.borders = borders;
    }
    return keptUnless(borders !== undefined);
  },
  shd: (child, formatting) => {
    const shading = parseShading(child);
    if (shading) {
      formatting.shading = shading;
    }
    return keptUnless(shading !== undefined);
  },
  noWrap: (child, formatting) => {
    formatting.noWrap = parseBooleanElement(child);
  },
  tcMar: (child, formatting) => {
    const margins = parseCellMargins(child);
    if (margins) {
      formatting.margins = margins;
    }
    return keptUnless(margins !== undefined);
  },
  textDirection: (child, formatting) => {
    const textDir = narrowEnum(getAttribute(child, "w", "val"), TextDirectionSchema);
    if (textDir) {
      formatting.textDirection = textDir;
    }
    return keptUnless(textDir !== undefined);
  },
  tcFitText: (child, formatting) => {
    formatting.fitText = parseBooleanElement(child);
  },
  vAlign: (child, formatting) => {
    const vAlign = getAttribute(child, "w", "val");
    if (vAlign === "top" || vAlign === "center" || vAlign === "bottom") {
      formatting.verticalAlign = vAlign;
      return;
    }
    return CAPTURE;
  },
  hideMark: (child, formatting) => {
    formatting.hideMark = parseBooleanElement(child);
  },
  headers: CAPTURE,
  cellIns: CELL_INSERTION_OWNER,
  cellDel: CELL_DELETION_OWNER,
  cellMerge: CELL_MERGE_OWNER,
  tcPrChange: CELL_PROPERTY_CHANGE_OWNER
};
function parseTableCellProperties(tcPrElement) {
  if (!tcPrElement) {
    return;
  }
  const formatting = {};
  const preserved = dispatchChildrenWithContext({
    element: tcPrElement,
    container: "cell-properties",
    handlers: CELL_PROPERTY_HANDLERS,
    capturePosition: sequencePositions("cell-properties", tcPrElement),
    context: formatting
  });
  if (preserved) {
    formatting.preserved = preserved;
  }
  return withSourceXml(formatting, tcPrElement);
}
var createCustomXmlWrapper = (element, identity) => ({
  id: identity.next++,
  ...blockCustomXmlShell(element)
});
var recordCustomXmlWrapper = (wrapped, wrapper) => {
  for (const item of wrapped) {
    item.carrierStack = [
      { type: "customXml", wrapper },
      ...item.carrierStack ?? []
    ];
  }
};
var recordContentControl = (wrapped, carriers, sdtElement) => {
  const properties = parseSdtProperties(findWordprocessingChild(sdtElement, "sdtPr"), findWordprocessingChild(sdtElement, "sdtEndPr"));
  const siblings = captureSdtSiblingMarkers(sdtElement);
  if (siblings.before.length > 0) {
    properties.rawSdtChildrenBeforeContent = siblings.before;
  }
  if (siblings.after.length > 0) {
    properties.rawSdtChildrenAfterContent = siblings.after;
  }
  for (const item of wrapped) {
    item.contentControls = [properties, ...item.contentControls ?? []];
    item.carrierStack = [
      { type: "sdt", properties },
      ...item.carrierStack ?? []
    ];
  }
  for (const item of carriers) {
    item.contentControls = [properties, ...item.contentControls ?? []];
    item.carrierStack = [
      { type: "sdt", properties },
      ...item.carrierStack ?? []
    ];
  }
};
function withContainerXmlns(options, element) {
  return {
    ...options,
    rootXmlns: mergeXmlnsDeclarations(options?.rootXmlns ?? {}, element),
    previews: options?.previews ?? standalonePreviewLedger()
  };
}
var findLastFlowBlock = (blocks) => {
  for (let index = blocks.length - 1;index >= 0; index -= 1) {
    const block = blocks[index];
    if (block?.type === "paragraph" || block?.type === "table") {
      return block;
    }
    if (block?.type === "blockSdt" || block?.type === "blockCustomXml") {
      const nested = findLastFlowBlock(block.content);
      if (nested) {
        return nested;
      }
    }
  }
  return;
};
var CELL_CONTENT_UNDECLARED = {
  AlternateContent: (child, walk) => {
    const selectedBranch = selectAlternateContentBranch(child);
    if (!selectedBranch) {
      return;
    }
    dispatchCellChildren(selectedBranch, {
      ...walk,
      options: withContainerXmlns(withContainerXmlns(walk.options, child), selectedBranch)
    });
  }
};
var CELL_CONTENT_HANDLERS = {
  p: (child, {
    resources: { styles, theme, numbering, rels, media },
    options,
    modelled
  }) => {
    const para = parseParagraph(child, styles, theme, numbering, rels, media, {
      ...options,
      runConsolidation: "deferred"
    });
    enrichParagraphTextBoxes(para, child, styles, theme, numbering, rels, media, parseTable, options.previews);
    modelled.push(para);
  },
  tbl: (child, {
    resources: { styles, theme, numbering, rels, media },
    options,
    modelled
  }) => {
    const table = parseTable(child, styles, theme, numbering, rels, media, options);
    if (!table) {
      return;
    }
    modelled.push(table);
  },
  sdt: (child, { resources, options, modelled }) => {
    const properties = parseSdtProperties(findWordprocessingChild(child, "sdtPr"), findWordprocessingChild(child, "sdtEndPr"));
    const siblings = captureSdtSiblingMarkers(child);
    if (siblings.before.length > 0) {
      properties.rawSdtChildrenBeforeContent = siblings.before;
    }
    if (siblings.after.length > 0) {
      properties.rawSdtChildrenAfterContent = siblings.after;
    }
    const sdtContent = findWordprocessingChild(child, "sdtContent");
    if (!sdtContent) {
      return CAPTURE;
    }
    modelled.push({
      type: "blockSdt",
      properties,
      content: parseCellChildren({
        element: sdtContent,
        resources,
        options: withContainerXmlns(withContainerXmlns(options, child), sdtContent),
        requireTrailingParagraph: false
      })
    });
    return;
  },
  customXml: (child, { resources, options, modelled }) => {
    const customXml = {
      type: "blockCustomXml",
      ...blockCustomXmlShell(child),
      content: parseCellChildren({
        element: child,
        resources,
        options: withContainerXmlns(options, child),
        requireTrailingParagraph: false
      })
    };
    modelled.push(customXml);
  },
  bookmarkStart: (child, { modelled }) => {
    modelled.push(parseBookmarkStart(child));
  },
  bookmarkEnd: (child, { modelled }) => {
    modelled.push(parseBookmarkEnd(child));
  },
  ...BLOCK_MOVE_RANGE_MARKER_HANDLERS,
  ...BLOCK_COMMENT_RANGE_MARKER_HANDLERS,
  tcPr: CELL_PROPERTIES_OWNER,
  sectPr: CAPTURE,
  altChunk: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  del: CAPTURE,
  ins: CAPTURE,
  moveFrom: CAPTURE,
  moveTo: CAPTURE,
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE
};
var dispatchCellChildren = (childContainer, walk) => {
  const preserved = dispatchChildrenWithContext({
    element: childContainer,
    container: "block-content",
    capturePosition: () => walk.modelled.length,
    undeclared: CELL_CONTENT_UNDECLARED,
    handlers: CELL_CONTENT_HANDLERS,
    context: walk
  });
  if (preserved?.children) {
    walk.captured.push(...preserved.children);
  }
};
var parseCellChildren = ({
  element,
  resources,
  options,
  requireTrailingParagraph
}) => {
  const walk = {
    resources,
    options,
    modelled: [],
    captured: []
  };
  dispatchCellChildren(element, walk);
  const { modelled, captured } = walk;
  if (requireTrailingParagraph) {
    const lastBlock = findLastFlowBlock(modelled);
    if (lastBlock?.type !== "paragraph") {
      const implied = { type: "paragraph", content: [] };
      readUnnamedParagraphId(implied, element);
      modelled.push(implied);
    }
  }
  return withCustomXmlMarkupRevisions(withPreservedChildren(modelled, { children: captured }, (xml) => ({
    type: "preservedBlock",
    xml
  })));
};
function parseCellContent(tcElement, styles, theme, numbering, rels, media, options) {
  return parseCellChildren({
    element: tcElement,
    resources: { styles, theme, numbering, rels, media },
    options,
    requireTrailingParagraph: true
  });
}
function parseTableCell(tcElement, styles, theme, numbering, rels, media, options) {
  const cell = {
    type: "tableCell",
    content: []
  };
  const id = getAttributeByNamespaceUri(tcElement, WORDPROCESSINGML_NAMESPACE_URIS, "id");
  if (id !== null) {
    cell.id = id;
  }
  const tcPrElement = findChild(tcElement, "w", "tcPr");
  const formatting = parseTableCellProperties(tcPrElement);
  if (formatting) {
    cell.formatting = formatting;
  }
  const cellPropChanges = parseTableCellPropertyChanges(tcPrElement, formatting);
  if (cellPropChanges !== undefined) {
    cell.propertyChanges = cellPropChanges;
  }
  const cellStructChange = parseTableCellStructuralChange(tcPrElement);
  if (cellStructChange !== undefined) {
    cell.structuralChange = cellStructChange;
  }
  cell.content = parseCellContent(tcElement, styles, theme, numbering, rels, media, withContainerXmlns(options, tcElement));
  return cell;
}
var positionRowMoveRange = (type) => (child, { row, moveRangeMarkers, sourceOrder }) => {
  moveRangeMarkers.push({
    index: row.cells.length,
    sourceOrder: sourceOrder.next++,
    marker: parseNativeMoveRange(child, type)
  });
};
var ROW_CONTENT_HANDLERS = {
  tc: (child, {
    resources: { styles, theme, numbering, rels, media },
    options,
    row
  }) => {
    row.cells.push(parseTableCell(child, styles, theme, numbering, rels, media, options));
  },
  sdt: (child, walk) => {
    const { options, row, bookmarks, moveRangeMarkers, preservedChildren } = walk;
    const sdtContent = findWordprocessingChild(child, "sdtContent");
    if (!sdtContent) {
      return CAPTURE;
    }
    const firstWrapped = row.cells.length;
    const firstCaptured = preservedChildren.length;
    const firstBookmark = bookmarks.length;
    const firstMoveRange = moveRangeMarkers.length;
    const sdtOptions = withContainerXmlns(options, child);
    dispatchRowChildren(sdtContent, {
      ...walk,
      options: withContainerXmlns(sdtOptions, sdtContent)
    });
    const wrapped = row.cells.slice(firstWrapped);
    if (wrapped.length === 0) {
      preservedChildren.splice(firstCaptured);
      bookmarks.splice(firstBookmark);
      moveRangeMarkers.splice(firstMoveRange);
      return CAPTURE;
    }
    recordContentControl(wrapped, [
      ...preservedChildren.slice(firstCaptured),
      ...bookmarks.slice(firstBookmark),
      ...moveRangeMarkers.slice(firstMoveRange)
    ], child);
    return;
  },
  customXml: (child, walk) => {
    const firstWrapped = walk.row.cells.length;
    const firstCaptured = walk.preservedChildren.length;
    const firstBookmark = walk.bookmarks.length;
    const firstMoveRange = walk.moveRangeMarkers.length;
    dispatchRowChildren(child, walk);
    if (walk.row.cells.length === firstWrapped) {
      walk.preservedChildren.splice(firstCaptured);
      walk.bookmarks.splice(firstBookmark);
      walk.moveRangeMarkers.splice(firstMoveRange);
      return CAPTURE;
    }
    const wrapper = createCustomXmlWrapper(child, walk.customXmlIdentity);
    recordCustomXmlWrapper(walk.row.cells.slice(firstWrapped), wrapper);
    recordCustomXmlWrapper(walk.preservedChildren.slice(firstCaptured), wrapper);
    recordCustomXmlWrapper(walk.bookmarks.slice(firstBookmark), wrapper);
    recordCustomXmlWrapper(walk.moveRangeMarkers.slice(firstMoveRange), wrapper);
    return;
  },
  bookmarkStart: (child, { row, bookmarks, sourceOrder }) => {
    bookmarks.push({
      index: row.cells.length,
      sourceOrder: sourceOrder.next++,
      marker: parseBookmarkStart(child)
    });
  },
  bookmarkEnd: (child, { row, bookmarks, sourceOrder }) => {
    bookmarks.push({
      index: row.cells.length,
      sourceOrder: sourceOrder.next++,
      marker: parseBookmarkEnd(child)
    });
  },
  ...ROW_CHILD_OWNERS,
  commentRangeEnd: CAPTURE,
  commentRangeStart: CAPTURE,
  customXmlPr: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  del: CAPTURE,
  ins: CAPTURE,
  moveFrom: CAPTURE,
  moveFromRangeEnd: positionRowMoveRange("moveFromRangeEnd"),
  moveFromRangeStart: positionRowMoveRange("moveFromRangeStart"),
  moveTo: CAPTURE,
  moveToRangeEnd: positionRowMoveRange("moveToRangeEnd"),
  moveToRangeStart: positionRowMoveRange("moveToRangeStart"),
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE,
  tr: (child, { options }) => {
    options.context?.warn({
      code: PARSE_WARNING_CODES.nestedRowOpaque,
      element: child.name ?? "w:tr"
    });
    return CAPTURE;
  }
};
var dispatchRowChildren = (element, walk) => {
  const orders = [];
  const captured = dispatchChildrenWithContext({
    element,
    container: "row-content",
    capturePosition: () => {
      orders.push(walk.sourceOrder.next++);
      return walk.row.cells.length;
    },
    handlers: ROW_CONTENT_HANDLERS,
    context: walk
  });
  for (const [index, child] of (captured?.children ?? []).entries()) {
    const sourceOrder = orders.at(index);
    walk.preservedChildren.push({
      ...child,
      ...sourceOrder === undefined ? {} : { sourceOrder }
    });
  }
};
function parseTableRow(trElement, styles, theme, numbering, rels, media, options) {
  const row = {
    type: "tableRow",
    cells: []
  };
  const tblPrExElement = findChild(trElement, "w", "tblPrEx");
  const exceptions = parseTablePropertyExceptions(tblPrExElement);
  if (exceptions) {
    row.tablePropertyExceptions = exceptions;
  }
  const exceptionChanges = parseTablePropertyExceptionChanges(tblPrExElement, exceptions);
  if (exceptionChanges !== undefined) {
    row.tablePropertyExceptionChanges = exceptionChanges;
  }
  const trPrElement = findChild(trElement, "w", "trPr");
  const formatting = parseTableRowProperties(trPrElement) ?? (trPrElement && retainsEmptyRowProperties(trElement) ? withSourceXml({}, trPrElement) : undefined);
  if (formatting) {
    row.formatting = formatting;
  }
  const rowPropChanges = parseTableRowPropertyChanges(trPrElement, formatting);
  if (rowPropChanges !== undefined) {
    row.propertyChanges = rowPropChanges;
  }
  const rowStructChange = parseTableRowStructuralChange(trPrElement);
  if (rowStructChange !== undefined) {
    row.structuralChange = rowStructChange;
  }
  const bookmarks = [];
  const moveRangeMarkers = [];
  const preservedChildren = [];
  dispatchRowChildren(trElement, {
    resources: { styles, theme, numbering, rels, media },
    options: withContainerXmlns(options, trElement),
    row,
    bookmarks,
    moveRangeMarkers,
    preservedChildren,
    sourceOrder: { next: 0 },
    customXmlIdentity: { next: 0 }
  });
  if (moveRangeMarkers.length === 0 || bookmarks.length === 0 && preservedChildren.length === 0) {
    for (const child of preservedChildren)
      delete child.sourceOrder;
    for (const bookmark of bookmarks)
      delete bookmark.sourceOrder;
    for (const move of moveRangeMarkers)
      delete move.sourceOrder;
  }
  if (preservedChildren.length > 0) {
    row.preserved = { children: preservedChildren };
  }
  if (bookmarks.length > 0) {
    row.bookmarks = bookmarks;
  }
  if (moveRangeMarkers.length > 0) {
    row.moveRangeMarkers = moveRangeMarkers;
  }
  const remainingAttributes = attributeRemainder({
    element: trElement,
    modelled: NO_MODELLED_ATTRIBUTES
  })?.filter((attribute) => !isEmptyRowPropertiesAttribute(attribute));
  if (remainingAttributes?.length) {
    row.preservedAttributes = remainingAttributes;
  }
  return row;
}
var declaredGridColumnWidths = (grid) => (grid === null ? [] : findChildren(grid, "w", "gridCol")).map((column) => parseNumericAttribute(column, "w", "w"));
var parseTableGridWidthFields = (grid, inferColumnCount) => {
  const widths = declaredGridColumnWidths(grid);
  return tableColumnWidthFields(widths.some((width) => width !== undefined && width >= 0) || widths.every((width) => width === undefined) ? widths : [], inferColumnCount);
};
function parseTableGrid(tblGridElement) {
  return parseTableGridWidthFields(tblGridElement).columnWidths;
}
function parseTableGridChange(gridElement) {
  const changeElement = findChild(gridElement, "w", "tblGridChange");
  if (!changeElement) {
    return;
  }
  const snapshot = findChild(changeElement, "w", "tblGrid");
  return {
    id: parseTrackedChangeInfo(changeElement).id,
    ...parseTableGeometryChange(changeElement),
    columnWidths: declaredGridColumnWidths(snapshot)
  };
}
function hasRowGridOffsets(rowElement) {
  const trPrElement = findChild(rowElement, "w", "trPr");
  if (!trPrElement) {
    return false;
  }
  const gridBefore = parseNumericAttribute(findChild(trPrElement, "w", "gridBefore"), "w", "val") ?? 0;
  const gridAfter = parseNumericAttribute(findChild(trPrElement, "w", "gridAfter"), "w", "val") ?? 0;
  return gridBefore > 0 || gridAfter > 0;
}
function getTableGridWidth(table) {
  const totalWidth = table.columnWidths?.reduce((sum, width) => sum + width, 0);
  if (!totalWidth || totalWidth <= 0) {
    return null;
  }
  return totalWidth;
}
function cellWidthCoversTableGrid(cell, tableGridWidth) {
  const width = cell.formatting?.width;
  if (!width || width.type !== "dxa" || tableGridWidth === null) {
    return false;
  }
  return width.value >= tableGridWidth;
}
function inferImplicitSingleCellRowSpans(table, rowsWithGridOffsets) {
  const gridColumnCount = table.columnWidths?.length ?? 0;
  if (gridColumnCount <= 1) {
    return;
  }
  const tableGridWidth = getTableGridWidth(table);
  if (tableGridWidth === null) {
    return;
  }
  for (const [rowIndex, row] of table.rows.entries()) {
    if (row.cells.length !== 1) {
      continue;
    }
    if (rowsWithGridOffsets.has(rowIndex)) {
      continue;
    }
    const cell = row.cells.at(0);
    if (!cell) {
      continue;
    }
    const currentSpan = cell.formatting?.gridSpan ?? 1;
    if (currentSpan >= gridColumnCount) {
      continue;
    }
    if (cell.formatting?.vMerge) {
      continue;
    }
    if (cell.formatting?.gridSpan != null) {
      continue;
    }
    if (!cellWidthCoversTableGrid(cell, tableGridWidth)) {
      continue;
    }
    cell.formatting = {
      ...cell.formatting,
      gridSpan: gridColumnCount
    };
  }
}
var TABLE_CONTENT_HANDLERS = {
  tr: (child, {
    resources: { styles, theme, numbering, rels, media },
    options,
    table,
    rowsWithGridOffsets
  }) => {
    const rowIndex = table.rows.length;
    table.rows.push(parseTableRow(child, styles, theme, numbering, rels, media, options));
    if (hasRowGridOffsets(child)) {
      rowsWithGridOffsets.add(rowIndex);
    }
  },
  sdt: (child, walk) => {
    const { options, table, bookmarks, preservedChildren } = walk;
    const sdtContent = findWordprocessingChild(child, "sdtContent");
    if (!sdtContent) {
      return CAPTURE;
    }
    const firstWrapped = table.rows.length;
    const firstCaptured = preservedChildren.length;
    const firstBookmark = bookmarks.length;
    const sdtOptions = withContainerXmlns(options, child);
    dispatchTableChildren(sdtContent, {
      ...walk,
      options: withContainerXmlns(sdtOptions, sdtContent)
    });
    const wrapped = table.rows.slice(firstWrapped);
    if (wrapped.length === 0) {
      preservedChildren.splice(firstCaptured);
      bookmarks.splice(firstBookmark);
      return CAPTURE;
    }
    recordContentControl(wrapped, [
      ...preservedChildren.slice(firstCaptured),
      ...bookmarks.slice(firstBookmark)
    ], child);
    return;
  },
  customXml: (child, walk) => {
    const firstWrapped = walk.table.rows.length;
    const firstCaptured = walk.preservedChildren.length;
    const firstBookmark = walk.bookmarks.length;
    dispatchTableChildren(child, walk);
    if (walk.table.rows.length === firstWrapped) {
      walk.preservedChildren.splice(firstCaptured);
      walk.bookmarks.splice(firstBookmark);
      return CAPTURE;
    }
    const wrapper = createCustomXmlWrapper(child, walk.customXmlIdentity);
    recordCustomXmlWrapper(walk.table.rows.slice(firstWrapped), wrapper);
    recordCustomXmlWrapper(walk.preservedChildren.slice(firstCaptured), wrapper);
    recordCustomXmlWrapper(walk.bookmarks.slice(firstBookmark), wrapper);
    return;
  },
  ...TABLE_CHILD_OWNERS,
  bookmarkStart: (child, { table, bookmarks }) => {
    bookmarks.push({
      index: table.rows.length,
      marker: parseBookmarkStart(child)
    });
  },
  bookmarkEnd: (child, { table, bookmarks }) => {
    bookmarks.push({
      index: table.rows.length,
      marker: parseBookmarkEnd(child)
    });
  },
  commentRangeEnd: CAPTURE,
  commentRangeStart: CAPTURE,
  customXmlPr: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  del: CAPTURE,
  ins: CAPTURE,
  moveFrom: CAPTURE,
  moveFromRangeEnd: CAPTURE,
  moveFromRangeStart: CAPTURE,
  moveTo: CAPTURE,
  moveToRangeEnd: CAPTURE,
  moveToRangeStart: CAPTURE,
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE
};
var dispatchTableChildren = (element, walk) => {
  const captured = dispatchChildrenWithContext({
    element,
    container: "table-content",
    capturePosition: () => walk.table.rows.length,
    handlers: TABLE_CONTENT_HANDLERS,
    context: walk
  });
  if (captured?.children) {
    walk.preservedChildren.push(...captured.children);
  }
};
function parseTable(tblElement, styles, theme, numbering, rels, media, options) {
  const table = {
    type: "table",
    rows: []
  };
  const tblPrElement = findChild(tblElement, "w", "tblPr");
  const formatting = parseTableProperties(tblPrElement);
  if (formatting) {
    table.formatting = formatting;
  }
  const tblPropChanges = parseTablePropertyChanges(tblPrElement, formatting);
  if (tblPropChanges !== undefined) {
    table.propertyChanges = tblPropChanges;
  }
  const gridElement = findChild(tblElement, "w", "tblGrid");
  if (gridElement) {
    const gridChange = parseTableGridChange(gridElement);
    table.formatting = {
      ...table.formatting,
      gridSourceXml: captureVerbatimXml(gridElement),
      ...gridChange === undefined ? {} : { gridChange }
    };
  }
  const rowsWithGridOffsets = new Set;
  const preservedChildren = [];
  const bookmarks = [];
  dispatchTableChildren(tblElement, {
    resources: { styles, theme, numbering, rels, media },
    options: withContainerXmlns(options, tblElement),
    table,
    rowsWithGridOffsets,
    bookmarks,
    preservedChildren,
    customXmlIdentity: { next: 0 }
  });
  if (table.rows.length === 0) {
    return;
  }
  if (preservedChildren.length > 0) {
    table.preserved = { children: preservedChildren };
  }
  if (bookmarks.length > 0) {
    table.bookmarks = bookmarks;
  }
  const gridChange = table.formatting?.gridChange;
  const geometry = gridChange?.geometryChange;
  if (gridChange !== undefined && geometry?.type === "mergeCells" && geometry.nestedMoves?.some(({ revisions }) => revisions !== undefined)) {
    const nestedMoves = geometry.nestedMoves.map((move) => {
      if (move.revisions === undefined)
        return move;
      const active = activeNestedTableRevisionHandoffs(table, move);
      if (active.length === move.revisions.length)
        return move;
      const { revisions: _original, ...anchors } = move;
      return active.length === 0 ? anchors : { ...anchors, revisions: active };
    });
    table.formatting = {
      ...table.formatting,
      gridChange: {
        ...gridChange,
        geometryChange: { ...geometry, nestedMoves }
      }
    };
  }
  Object.assign(table, parseTableGridWidthFields(gridElement, () => liveGridColumnCount(table)));
  if (table.formatting?.gridChange?.geometryChange === undefined)
    inferImplicitSingleCellRowSpans(table, rowsWithGridOffsets);
  const captured = table.formatting;
  if (captured?.gridSourceXml !== undefined && captured.gridSourceXml === modelTableGrid(table)) {
    const { gridSourceXml: _modelGrid, ...rest } = captured;
    if (Object.keys(rest).length > 0)
      table.formatting = rest;
    else
      delete table.formatting;
  }
  return table;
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
function isCellMergeContinuation(cell) {
  return cell.formatting?.vMerge === "continue";
}
function isCellMergeStart(cell) {
  return cell.formatting?.vMerge === "restart";
}
function isCellHorizontallyMerged(cell) {
  return (cell.formatting?.gridSpan ?? 1) > 1;
}
function hasHeaderRow(table) {
  if (table.rows.length === 0) {
    return false;
  }
  return table.rows[0].formatting?.header === true;
}
function getHeaderRows(table) {
  return table.rows.filter((row) => row.formatting?.header === true);
}
function isFloatingTable(table) {
  return table.formatting?.floating !== undefined;
}
export {
  CELL_CONTENT_HANDLERS,
  MAX_TABLE_COLUMNS,
  ROW_CONTENT_HANDLERS,
  TABLE_CONTENT_HANDLERS,
  getHeaderRows,
  getTableColumnCount,
  getTableRowCount,
  hasHeaderRow,
  isCellHorizontallyMerged,
  isCellMergeContinuation,
  isCellMergeStart,
  isFloatingTable,
  isTableCellMergeRevisionContinuation,
  isTableCellMergeRevisionValue,
  parseCellMargins,
  parseConditionalFormatStyle,
  parseFloatingTableProperties,
  parseTable,
  parseTableBorders,
  parseTableCell,
  parseTableCellProperties,
  parseTableGrid,
  parseTableGridChange,
  parseTableGridWidthFields,
  parseTableLook,
  parseTableMeasurement,
  parseTableProperties,
  parseTablePropertyExceptions,
  parseTableRow,
  parseTableRowProperties
};
