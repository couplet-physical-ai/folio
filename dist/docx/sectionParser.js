// src/docx/sectionParser.ts
import { MAX_PAGE_DIMENSION_TWIPS } from "../utils/units.js";
import {
  attributeRemainder,
  NO_MODELLED_ATTRIBUTES
} from "./attributeRemainder.js";
import { parseBorderSpec } from "./borderParser.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  keptUnless,
  sequencePositions
} from "./containerChildren.js";
import {
  parseFooterReference,
  parseHeaderReference
} from "./headerFooterRefParser.js";
import {
  parseEndnoteProperties,
  parseFootnoteProperties
} from "./notePropertiesParser.js";
import {
  narrowEnum,
  NumberFormatSchema,
  TextDirectionSchema
} from "./parserEnums.js";
import { parseSectionReferenceHistory } from "./sectionReferenceHistory.js";
import { parseThemeColorAttribute } from "./themeColorAttribute.js";
import { parsePropertyChangeInfo } from "./trackedChangeInfo.js";
import {
  findChild,
  findChildren,
  getAttribute,
  parseBooleanElement,
  parseNumericAttribute,
  parseOnOffAttribute
} from "./xmlParser.js";
var MAX_SECTION_COLUMNS = 45;
function parseOrientation(orient) {
  switch (orient) {
    case "landscape":
      return "landscape";
    case "portrait":
      return "portrait";
    default:
      return;
  }
}
function parseSectionStart(type) {
  switch (type) {
    case "continuous":
      return "continuous";
    case "nextPage":
      return "nextPage";
    case "oddPage":
      return "oddPage";
    case "evenPage":
      return "evenPage";
    case "nextColumn":
      return "nextColumn";
    default:
      return;
  }
}
function parseVerticalAlign(align) {
  switch (align) {
    case "top":
      return "top";
    case "center":
      return "center";
    case "both":
      return "both";
    case "bottom":
      return "bottom";
    default:
      return;
  }
}
function parseLineNumberRestart(restart) {
  switch (restart) {
    case "continuous":
      return "continuous";
    case "newPage":
      return "newPage";
    case "newSection":
      return "newSection";
    default:
      return;
  }
}
var SECTION_PROPERTY_HANDLERS = {
  headerReference: (child, { headerRefs, context }) => {
    const reference = parseHeaderReference(child, context);
    if (reference) {
      headerRefs.push(reference);
    }
  },
  footerReference: (child, { footerRefs, context }) => {
    const reference = parseFooterReference(child, context);
    if (reference) {
      footerRefs.push(reference);
    }
  },
  footnotePr: (child, { props }) => {
    const footnotePr = parseFootnoteProperties(child);
    if (Object.keys(footnotePr).length > 0) {
      props.footnotePr = footnotePr;
      return;
    }
    return CAPTURE;
  },
  endnotePr: (child, { props }) => {
    const endnotePr = parseEndnoteProperties(child);
    if (Object.keys(endnotePr).length > 0) {
      props.endnotePr = endnotePr;
      return;
    }
    return CAPTURE;
  },
  type: (child, { props }) => {
    const sectionStart = parseSectionStart(getAttribute(child, "w", "val"));
    if (sectionStart) {
      props.sectionStart = sectionStart;
    }
    return keptUnless(sectionStart !== undefined);
  },
  pgSz: (child, { props }) => {
    const width = parseNumericAttribute(child, "w", "w");
    if (width !== undefined) {
      props.pageWidth = Math.min(width, MAX_PAGE_DIMENSION_TWIPS);
    }
    const height = parseNumericAttribute(child, "w", "h");
    if (height !== undefined) {
      props.pageHeight = Math.min(height, MAX_PAGE_DIMENSION_TWIPS);
    }
    const orientation = parseOrientation(getAttribute(child, "w", "orient"));
    if (orientation) {
      props.orientation = orientation;
    }
    return keptUnless(width !== undefined || height !== undefined || orientation !== undefined);
  },
  pgMar: (child, { props }) => {
    const margins = [
      ["top", "marginTop"],
      ["bottom", "marginBottom"],
      ["left", "marginLeft"],
      ["right", "marginRight"],
      ["header", "headerDistance"],
      ["footer", "footerDistance"],
      ["gutter", "gutter"]
    ];
    let taken = false;
    for (const [attribute, field] of margins) {
      const value = parseNumericAttribute(child, "w", attribute);
      if (value !== undefined) {
        props[field] = value;
        taken = true;
      }
    }
    return keptUnless(taken);
  },
  paperSrc: (child, { props }) => {
    const first = parseNumericAttribute(child, "w", "first");
    if (first !== undefined) {
      props.paperSrcFirst = first;
    }
    const other = parseNumericAttribute(child, "w", "other");
    if (other !== undefined) {
      props.paperSrcOther = other;
    }
    return keptUnless(first !== undefined || other !== undefined);
  },
  pgBorders: (child, { props, context }) => keptUnless(readPageBorders(props, child, context)),
  lnNumType: (child, { props }) => {
    const lineNumbers = {};
    for (const [attribute, field] of [
      ["start", "start"],
      ["countBy", "countBy"],
      ["distance", "distance"]
    ]) {
      const value = parseNumericAttribute(child, "w", attribute);
      if (value !== undefined) {
        lineNumbers[field] = value;
      }
    }
    const restart = parseLineNumberRestart(getAttribute(child, "w", "restart"));
    if (restart) {
      lineNumbers.restart = restart;
    }
    if (Object.keys(lineNumbers).length === 0) {
      return CAPTURE;
    }
    props.lineNumbers = lineNumbers;
    return;
  },
  pgNumType: (child, { props }) => {
    const pageNumbering = {};
    const format = narrowEnum(getAttribute(child, "w", "fmt"), NumberFormatSchema);
    if (format) {
      pageNumbering.format = format;
    }
    const start = parseNumericAttribute(child, "w", "start");
    if (start !== undefined) {
      pageNumbering.start = start;
    }
    const chapterStyle = parseNumericAttribute(child, "w", "chapStyle");
    if (chapterStyle !== undefined) {
      pageNumbering.chapterStyle = chapterStyle;
    }
    const chapterSeparator = getAttribute(child, "w", "chapSep");
    if (chapterSeparator) {
      pageNumbering.chapterSeparator = chapterSeparator;
    }
    if (Object.keys(pageNumbering).length === 0) {
      return CAPTURE;
    }
    props.pageNumbering = pageNumbering;
    return;
  },
  cols: (child, { props }) => keptUnless(readColumns(props, child)),
  formProt: (child, { props, context }) => {
    props.formProtection = parseBooleanElement(child, "w", context);
  },
  vAlign: (child, { props }) => {
    const verticalAlign = parseVerticalAlign(getAttribute(child, "w", "val"));
    if (verticalAlign) {
      props.verticalAlign = verticalAlign;
    }
    return keptUnless(verticalAlign !== undefined);
  },
  noEndnote: (child, { props, context }) => {
    props.noEndnote = parseBooleanElement(child, "w", context);
  },
  titlePg: (child, { props, context }) => {
    props.titlePg = parseBooleanElement(child, "w", context);
  },
  textDirection: (child, { props }) => {
    const textDirection = narrowEnum(getAttribute(child, "w", "val"), TextDirectionSchema);
    if (textDirection) {
      props.textDirection = textDirection;
    }
    return keptUnless(textDirection !== undefined);
  },
  bidi: (child, { props, context }) => {
    props.bidi = parseBooleanElement(child, "w", context);
  },
  rtlGutter: (child, { props, context }) => {
    props.rtlGutter = parseBooleanElement(child, "w", context);
  },
  docGrid: (child, { props }) => {
    const docGrid = {};
    const gridType = getAttribute(child, "w", "type");
    if (gridType === "default" || gridType === "lines" || gridType === "linesAndChars" || gridType === "snapToChars") {
      docGrid.type = gridType;
    }
    const linePitch = parseNumericAttribute(child, "w", "linePitch");
    if (linePitch !== undefined) {
      docGrid.linePitch = linePitch;
    }
    const charSpace = parseNumericAttribute(child, "w", "charSpace");
    if (charSpace !== undefined) {
      docGrid.charSpace = charSpace;
    }
    props.docGrid = docGrid;
  },
  printerSettings: (child, { props }) => {
    const relationshipId = getAttribute(child, "r", "id");
    if (relationshipId) {
      props.printerSettingsRelationshipId = relationshipId;
    }
    return keptUnless(Boolean(relationshipId));
  },
  sectPrChange: (child, { propertyChanges }) => {
    const previousSectPr = findChild(child, "w", "sectPr");
    const change = {
      type: "sectionPropertyChange",
      info: parsePropertyChangeInfo(child)
    };
    if (previousSectPr) {
      change.previousProperties = parseSectionProperties(previousSectPr);
    }
    const previousReferences = parseSectionReferenceHistory(child);
    if (previousReferences !== undefined) {
      change.previousReferences = previousReferences;
    }
    propertyChanges.push(change);
  }
};
var SECTION_PROPERTY_UNDECLARED = {
  background: (child, { props, context }) => keptUnless(readBackground(props, child, context)),
  evenAndOddHeaders: (child, { props, context }) => {
    props.evenAndOddHeaders = parseBooleanElement(child, "w", context);
  },
  footnoteColumns: (child, { props }) => {
    const columns = parseNumericAttribute(child, "w", "val");
    if (columns !== undefined) {
      props.footnoteColumns = columns;
    }
    return keptUnless(columns !== undefined);
  }
};
function parseSectionProperties(sectPr, context) {
  const props = {};
  if (!sectPr) {
    return props;
  }
  const headerRefs = [];
  const footerRefs = [];
  const propertyChanges = [];
  const preserved = dispatchChildrenWithContext({
    element: sectPr,
    container: "section-properties",
    handlers: SECTION_PROPERTY_HANDLERS,
    capturePosition: sequencePositions("section-properties", sectPr),
    undeclared: SECTION_PROPERTY_UNDECLARED,
    context: { props, headerRefs, footerRefs, propertyChanges, context }
  });
  if (preserved) {
    props.preserved = preserved;
  }
  if (headerRefs.length > 0) {
    props.headerReferences = headerRefs;
  }
  if (footerRefs.length > 0) {
    props.footerReferences = footerRefs;
  }
  if (propertyChanges.length > 0) {
    props.propertyChanges = propertyChanges;
  }
  const remainder = attributeRemainder({
    element: sectPr,
    modelled: NO_MODELLED_ATTRIBUTES
  });
  if (remainder) {
    props.preservedAttributes = remainder;
  }
  return props;
}
function readColumns(props, cols) {
  const num = parseNumericAttribute(cols, "w", "num");
  if (num !== undefined) {
    props.columnCount = Math.min(num, MAX_SECTION_COLUMNS);
  }
  const space = parseNumericAttribute(cols, "w", "space");
  if (space !== undefined) {
    props.columnSpace = space;
  }
  const equalWidth = parseOnOffAttribute(cols, "w", "equalWidth");
  if (equalWidth !== undefined) {
    props.equalWidth = equalWidth;
  }
  const separator = parseOnOffAttribute(cols, "w", "sep");
  if (separator !== undefined) {
    props.separator = separator;
  }
  const colElements = findChildren(cols, "w", "col");
  if (colElements.length > 0) {
    props.columns = colElements.map((colEl) => {
      const column = {};
      const colWidth = parseNumericAttribute(colEl, "w", "w");
      if (colWidth !== undefined) {
        column.width = colWidth;
      }
      const colSpace = parseNumericAttribute(colEl, "w", "space");
      if (colSpace !== undefined) {
        column.space = colSpace;
      }
      return column;
    });
    if (props.columnCount === undefined) {
      props.columnCount = colElements.length;
    }
  }
  return num !== undefined || space !== undefined || equalWidth !== undefined || separator !== undefined || colElements.length > 0;
}
function readPageBorders(props, pgBorders, context) {
  const pageBorders = {};
  for (const side of ["top", "bottom", "left", "right"]) {
    const border = parseBorderSpec(findChild(pgBorders, "w", side), context);
    if (border) {
      pageBorders[side] = border;
    }
  }
  const display = getAttribute(pgBorders, "w", "display");
  if (display === "allPages" || display === "firstPage" || display === "notFirstPage") {
    pageBorders.display = display;
  }
  const offsetFrom = getAttribute(pgBorders, "w", "offsetFrom");
  if (offsetFrom === "page" || offsetFrom === "text") {
    pageBorders.offsetFrom = offsetFrom;
  }
  const zOrder = getAttribute(pgBorders, "w", "zOrder");
  if (zOrder === "front" || zOrder === "back") {
    pageBorders.zOrder = zOrder;
  }
  if (Object.keys(pageBorders).length === 0) {
    return false;
  }
  props.pageBorders = pageBorders;
  return true;
}
function readBackground(props, background, context) {
  const pageBackground = {};
  const colorVal = getAttribute(background, "w", "color");
  if (colorVal && colorVal !== "auto") {
    pageBackground.color = { rgb: colorVal };
  }
  const backgroundThemeColor = parseThemeColorAttribute({
    raw: getAttribute(background, "w", "themeColor"),
    element: background.name ?? "w:background",
    context
  });
  if (backgroundThemeColor !== undefined) {
    pageBackground.themeColor = backgroundThemeColor;
  }
  const themeTint = getAttribute(background, "w", "themeTint");
  if (themeTint) {
    pageBackground.themeTint = themeTint;
  }
  const themeShade = getAttribute(background, "w", "themeShade");
  if (themeShade) {
    pageBackground.themeShade = themeShade;
  }
  if (Object.keys(pageBackground).length === 0) {
    return false;
  }
  props.background = pageBackground;
  return true;
}
function getPageWidthPixels(props, defaultWidth = 12240) {
  const twips = props.pageWidth ?? defaultWidth;
  return Math.round(twips / 1440 * 96);
}
function getPageHeightPixels(props, defaultHeight = 15840) {
  const twips = props.pageHeight ?? defaultHeight;
  return Math.round(twips / 1440 * 96);
}
function getContentWidthPixels(props) {
  const pageWidth = props.pageWidth ?? 12240;
  const marginLeft = props.marginLeft ?? 1440;
  const marginRight = props.marginRight ?? 1440;
  const twips = pageWidth - marginLeft - marginRight;
  return Math.round(twips / 1440 * 96);
}
function getContentHeightPixels(props) {
  const pageHeight = props.pageHeight ?? 15840;
  const marginTop = props.marginTop ?? 1440;
  const marginBottom = props.marginBottom ?? 1440;
  const twips = pageHeight - marginTop - marginBottom;
  return Math.round(twips / 1440 * 96);
}
function getMarginsPixels(props) {
  const twipsToPixels = (twips, defaultTwips) => Math.round((twips ?? defaultTwips) / 1440 * 96);
  return {
    top: twipsToPixels(props.marginTop, 1440),
    bottom: twipsToPixels(props.marginBottom, 1440),
    left: twipsToPixels(props.marginLeft, 1440),
    right: twipsToPixels(props.marginRight, 1440),
    header: twipsToPixels(props.headerDistance, 720),
    footer: twipsToPixels(props.footerDistance, 720),
    gutter: twipsToPixels(props.gutter, 0)
  };
}
function hasDifferentFirstPage(props) {
  return props.titlePg === true;
}
function hasDifferentOddEven(props) {
  return props.evenAndOddHeaders === true;
}
function getColumnCount(props) {
  return Math.max(1, props.columnCount ?? 1);
}
function isLandscape(props) {
  return props.orientation === "landscape";
}
function hasPageBorders(props) {
  if (!props.pageBorders) {
    return false;
  }
  return !!(props.pageBorders.top || props.pageBorders.bottom || props.pageBorders.left || props.pageBorders.right);
}
function hasLineNumbers(props) {
  return !!props.lineNumbers;
}
function getDefaultSectionProperties() {
  return {
    pageWidth: 12240,
    pageHeight: 15840,
    orientation: "portrait",
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1440,
    marginRight: 1440,
    headerDistance: 720,
    footerDistance: 720,
    gutter: 0,
    columnCount: 1,
    columnSpace: 720,
    equalWidth: true,
    sectionStart: "nextPage",
    verticalAlign: "top"
  };
}
function mergeSectionProperties(base, override) {
  const result = { ...base };
  if (override.pageWidth !== undefined) {
    result.pageWidth = override.pageWidth;
  }
  if (override.pageHeight !== undefined) {
    result.pageHeight = override.pageHeight;
  }
  if (override.orientation !== undefined) {
    result.orientation = override.orientation;
  }
  if (override.marginTop !== undefined) {
    result.marginTop = override.marginTop;
  }
  if (override.marginBottom !== undefined) {
    result.marginBottom = override.marginBottom;
  }
  if (override.marginLeft !== undefined) {
    result.marginLeft = override.marginLeft;
  }
  if (override.marginRight !== undefined) {
    result.marginRight = override.marginRight;
  }
  if (override.headerDistance !== undefined) {
    result.headerDistance = override.headerDistance;
  }
  if (override.footerDistance !== undefined) {
    result.footerDistance = override.footerDistance;
  }
  if (override.gutter !== undefined) {
    result.gutter = override.gutter;
  }
  if (override.columnCount !== undefined) {
    result.columnCount = override.columnCount;
  }
  if (override.columnSpace !== undefined) {
    result.columnSpace = override.columnSpace;
  }
  if (override.equalWidth !== undefined) {
    result.equalWidth = override.equalWidth;
  }
  if (override.separator !== undefined) {
    result.separator = override.separator;
  }
  if (override.columns !== undefined) {
    result.columns = override.columns;
  }
  if (override.sectionStart !== undefined) {
    result.sectionStart = override.sectionStart;
  }
  if (override.verticalAlign !== undefined) {
    result.verticalAlign = override.verticalAlign;
  }
  if (override.textDirection !== undefined) {
    result.textDirection = override.textDirection;
  }
  if (override.bidi !== undefined) {
    result.bidi = override.bidi;
  }
  if (override.headerReferences !== undefined) {
    result.headerReferences = override.headerReferences;
  }
  if (override.footerReferences !== undefined) {
    result.footerReferences = override.footerReferences;
  }
  if (override.titlePg !== undefined) {
    result.titlePg = override.titlePg;
  }
  if (override.evenAndOddHeaders !== undefined) {
    result.evenAndOddHeaders = override.evenAndOddHeaders;
  }
  if (override.lineNumbers !== undefined) {
    result.lineNumbers = override.lineNumbers;
  }
  if (override.pageNumbering !== undefined) {
    result.pageNumbering = override.pageNumbering;
  }
  if (override.pageBorders !== undefined) {
    result.pageBorders = override.pageBorders;
  }
  if (override.background !== undefined) {
    result.background = override.background;
  }
  if (override.footnotePr !== undefined) {
    result.footnotePr = override.footnotePr;
  }
  if (override.endnotePr !== undefined) {
    result.endnotePr = override.endnotePr;
  }
  if (override.docGrid !== undefined) {
    result.docGrid = override.docGrid;
  }
  if (override.paperSrcFirst !== undefined) {
    result.paperSrcFirst = override.paperSrcFirst;
  }
  if (override.paperSrcOther !== undefined) {
    result.paperSrcOther = override.paperSrcOther;
  }
  if (override.formProtection !== undefined) {
    result.formProtection = override.formProtection;
  }
  if (override.noEndnote !== undefined) {
    result.noEndnote = override.noEndnote;
  }
  if (override.rtlGutter !== undefined) {
    result.rtlGutter = override.rtlGutter;
  }
  if (override.printerSettingsRelationshipId !== undefined) {
    result.printerSettingsRelationshipId = override.printerSettingsRelationshipId;
  }
  return result;
}
export {
  getColumnCount,
  getContentHeightPixels,
  getContentWidthPixels,
  getDefaultSectionProperties,
  getMarginsPixels,
  getPageHeightPixels,
  getPageWidthPixels,
  hasDifferentFirstPage,
  hasDifferentOddEven,
  hasLineNumbers,
  hasPageBorders,
  isLandscape,
  mergeSectionProperties,
  parseSectionProperties
};
