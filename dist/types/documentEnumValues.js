// src/types/documentEnumValues.ts
import {
  COUNTER_FORMATS,
  NUMBER_FORMATS,
  PARAGRAPH_ALIGNMENTS,
  PRESET_LINE_DASH_VALS,
  TAB_STOP_ALIGNMENTS,
  TABLE_ALIGNMENTS,
  TEXT_DIRECTIONS
} from "@stll/docx-core/model";
var SHAPE_TEXT_ANCHOR_VALUES = [
  "top",
  "middle",
  "bottom",
  "distributed",
  "justified"
];
var normalizeShapeTextAnchor = (value) => {
  if (value === "center") {
    return "middle";
  }
  for (const anchor of SHAPE_TEXT_ANCHOR_VALUES) {
    if (value === anchor) {
      return anchor;
    }
  }
  return;
};
var UNDERLINE_STYLE_VALUES = [
  "none",
  "single",
  "words",
  "double",
  "thick",
  "dotted",
  "dottedHeavy",
  "dash",
  "dashedHeavy",
  "dashLong",
  "dashLongHeavy",
  "dotDash",
  "dashDotHeavy",
  "dotDotDash",
  "dashDotDotHeavy",
  "wave",
  "wavyHeavy",
  "wavyDouble"
];
var HIGHLIGHT_COLOR_VALUES = [
  "black",
  "blue",
  "cyan",
  "darkBlue",
  "darkCyan",
  "darkGray",
  "darkGreen",
  "darkMagenta",
  "darkRed",
  "darkYellow",
  "green",
  "lightGray",
  "magenta",
  "none",
  "red",
  "white",
  "yellow"
];
var TEXT_EFFECT_VALUES = [
  "none",
  "blinkBackground",
  "lights",
  "antsBlack",
  "antsRed",
  "shimmer",
  "sparkle"
];
var EMPHASIS_MARK_VALUES = [
  "none",
  "dot",
  "comma",
  "circle",
  "underDot"
];
var FONT_THEME_VALUES = [
  "majorAscii",
  "majorHAnsi",
  "majorEastAsia",
  "majorBidi",
  "minorAscii",
  "minorHAnsi",
  "minorEastAsia",
  "minorBidi"
];
var FONT_HINT_VALUES = [
  "default",
  "eastAsia",
  "cs"
];
var PARAGRAPH_ALIGNMENT_VALUES = PARAGRAPH_ALIGNMENTS;
var LINE_SPACING_RULE_VALUES = [
  "auto",
  "exact",
  "atLeast"
];
var TAB_STOP_ALIGNMENT_VALUES = TAB_STOP_ALIGNMENTS;
var TAB_LEADER_VALUES = [
  "none",
  "dot",
  "hyphen",
  "underscore",
  "heavy",
  "middleDot"
];
var POSITIONAL_TAB_RELATIVE_TO_VALUES = ["margin", "indent"];
var POSITIONAL_TAB_ALIGNMENT_VALUES = ["left", "center", "right"];
var POSITIONAL_TAB_LEADER_VALUES = [
  "none",
  "dot",
  "hyphen",
  "underscore",
  "middleDot"
];
var FRAME_X_ALIGN_VALUES = [
  "left",
  "center",
  "right",
  "inside",
  "outside"
];
var FRAME_Y_ALIGN_VALUES = [
  "top",
  "center",
  "bottom",
  "inside",
  "outside",
  "inline"
];
var FRAME_WRAP_VALUES = [
  "around",
  "auto",
  "none",
  "notBeside",
  "through",
  "tight"
];
var SDT_LOCK_VALUES = [
  "sdtLocked",
  "contentLocked",
  "sdtContentLocked",
  "unlocked"
];
var SDT_TYPE_VALUES = [
  "richText",
  "plainText",
  "date",
  "dropdown",
  "comboBox",
  "checkbox",
  "picture",
  "buildingBlockGallery",
  "group",
  "unknown"
];
var FIELD_TYPE_VALUES = [
  "PAGE",
  "NUMPAGES",
  "NUMWORDS",
  "NUMCHARS",
  "DATE",
  "TIME",
  "CREATEDATE",
  "SAVEDATE",
  "PRINTDATE",
  "AUTHOR",
  "TITLE",
  "SUBJECT",
  "KEYWORDS",
  "COMMENTS",
  "FILENAME",
  "FILESIZE",
  "TEMPLATE",
  "DOCPROPERTY",
  "DOCVARIABLE",
  "REF",
  "PAGEREF",
  "NOTEREF",
  "HYPERLINK",
  "TOC",
  "TOA",
  "INDEX",
  "SEQ",
  "STYLEREF",
  "AUTONUM",
  "AUTONUMLGL",
  "AUTONUMOUT",
  "LISTNUM",
  "IF",
  "MERGEFIELD",
  "NEXT",
  "NEXTIF",
  "ASK",
  "SET",
  "QUOTE",
  "INCLUDETEXT",
  "INCLUDEPICTURE",
  "SYMBOL",
  "ADVANCE",
  "EDITTIME",
  "REVNUM",
  "SECTION",
  "SECTIONPAGES",
  "USERADDRESS",
  "USERNAME",
  "USERINITIALS",
  "UNKNOWN"
];
var STYLE_TYPE_VALUES = [
  "paragraph",
  "character",
  "numbering",
  "table"
];
var CONDITIONAL_STYLE_TYPE_VALUES = [
  "band1Horz",
  "band1Vert",
  "band2Horz",
  "band2Vert",
  "firstCol",
  "firstRow",
  "lastCol",
  "lastRow",
  "neCell",
  "nwCell",
  "seCell",
  "swCell",
  "wholeTable"
];
var TABLE_WIDTH_TYPE_VALUES = [
  "auto",
  "dxa",
  "nil",
  "pct"
];
var TABLE_JUSTIFICATION_VALUES = TABLE_ALIGNMENTS;
var TABLE_ROW_HEIGHT_RULE_VALUES = ["auto", "atLeast", "exact"];
var TABLE_CELL_VERTICAL_ALIGNMENT_VALUES = ["top", "center", "bottom"];
var TEXT_DIRECTION_VALUES = TEXT_DIRECTIONS;
var SHADING_PATTERN_VALUES = [
  "clear",
  "solid",
  "horzStripe",
  "vertStripe",
  "reverseDiagStripe",
  "diagStripe",
  "horzCross",
  "diagCross",
  "thinHorzStripe",
  "thinVertStripe",
  "thinReverseDiagStripe",
  "thinDiagStripe",
  "thinHorzCross",
  "thinDiagCross",
  "pct5",
  "pct10",
  "pct12",
  "pct15",
  "pct20",
  "pct25",
  "pct30",
  "pct35",
  "pct37",
  "pct40",
  "pct45",
  "pct50",
  "pct55",
  "pct60",
  "pct62",
  "pct65",
  "pct70",
  "pct75",
  "pct80",
  "pct85",
  "pct87",
  "pct90",
  "pct95",
  "nil"
];
var FLOATING_TABLE_X_SPEC_VALUES = [
  "left",
  "center",
  "right",
  "inside",
  "outside"
];
var FLOATING_TABLE_Y_SPEC_VALUES = [
  "top",
  "center",
  "bottom",
  "inside",
  "outside",
  "inline"
];
var IMAGE_WRAP_TYPE_VALUES = [
  "inline",
  "square",
  "tight",
  "through",
  "topAndBottom",
  "behind",
  "inFront"
];
var IMAGE_HORIZONTAL_RELATIVE_TO_VALUES = [
  "character",
  "column",
  "insideMargin",
  "leftMargin",
  "margin",
  "outsideMargin",
  "page",
  "rightMargin"
];
var IMAGE_HORIZONTAL_ALIGNMENT_VALUES = [
  "left",
  "right",
  "center",
  "inside",
  "outside"
];
var IMAGE_VERTICAL_RELATIVE_TO_VALUES = [
  "insideMargin",
  "line",
  "margin",
  "outsideMargin",
  "page",
  "paragraph",
  "topMargin",
  "bottomMargin"
];
var IMAGE_VERTICAL_ALIGNMENT_VALUES = [
  "top",
  "bottom",
  "center",
  "inside",
  "outside"
];
var IMAGE_WRAP_TEXT_VALUES = [
  "bothSides",
  "left",
  "right",
  "largest"
];
var SHAPE_TYPE_VALUES = [
  "rect",
  "roundRect",
  "ellipse",
  "triangle",
  "rtTriangle",
  "parallelogram",
  "trapezoid",
  "pentagon",
  "hexagon",
  "heptagon",
  "octagon",
  "decagon",
  "dodecagon",
  "star4",
  "star5",
  "star6",
  "star7",
  "star8",
  "star10",
  "star12",
  "star16",
  "star24",
  "star32",
  "line",
  "straightConnector1",
  "bentConnector2",
  "bentConnector3",
  "bentConnector4",
  "bentConnector5",
  "curvedConnector2",
  "curvedConnector3",
  "curvedConnector4",
  "curvedConnector5",
  "rightArrow",
  "leftArrow",
  "upArrow",
  "downArrow",
  "leftRightArrow",
  "upDownArrow",
  "quadArrow",
  "leftRightUpArrow",
  "bentArrow",
  "uturnArrow",
  "leftUpArrow",
  "bentUpArrow",
  "curvedRightArrow",
  "curvedLeftArrow",
  "curvedUpArrow",
  "curvedDownArrow",
  "stripedRightArrow",
  "notchedRightArrow",
  "homePlate",
  "chevron",
  "rightArrowCallout",
  "downArrowCallout",
  "leftArrowCallout",
  "upArrowCallout",
  "leftRightArrowCallout",
  "quadArrowCallout",
  "circularArrow",
  "flowChartProcess",
  "flowChartAlternateProcess",
  "flowChartDecision",
  "flowChartInputOutput",
  "flowChartPredefinedProcess",
  "flowChartInternalStorage",
  "flowChartDocument",
  "flowChartMultidocument",
  "flowChartTerminator",
  "flowChartPreparation",
  "flowChartManualInput",
  "flowChartManualOperation",
  "flowChartConnector",
  "flowChartOffpageConnector",
  "flowChartPunchedCard",
  "flowChartPunchedTape",
  "flowChartSummingJunction",
  "flowChartOr",
  "flowChartCollate",
  "flowChartSort",
  "flowChartExtract",
  "flowChartMerge",
  "flowChartOnlineStorage",
  "flowChartDelay",
  "flowChartMagneticTape",
  "flowChartMagneticDisk",
  "flowChartMagneticDrum",
  "flowChartDisplay",
  "wedgeRectCallout",
  "wedgeRoundRectCallout",
  "wedgeEllipseCallout",
  "cloudCallout",
  "borderCallout1",
  "borderCallout2",
  "borderCallout3",
  "accentCallout1",
  "accentCallout2",
  "accentCallout3",
  "callout1",
  "callout2",
  "callout3",
  "accentBorderCallout1",
  "accentBorderCallout2",
  "accentBorderCallout3",
  "actionButtonBlank",
  "actionButtonHome",
  "actionButtonHelp",
  "actionButtonInformation",
  "actionButtonBackPrevious",
  "actionButtonForwardNext",
  "actionButtonBeginning",
  "actionButtonEnd",
  "actionButtonReturn",
  "actionButtonDocument",
  "actionButtonSound",
  "actionButtonMovie",
  "irregularSeal1",
  "irregularSeal2",
  "frame",
  "halfFrame",
  "corner",
  "diagStripe",
  "chord",
  "arc",
  "bracketPair",
  "bracePair",
  "leftBracket",
  "rightBracket",
  "leftBrace",
  "rightBrace",
  "can",
  "cube",
  "bevel",
  "donut",
  "noSmoking",
  "blockArc",
  "foldedCorner",
  "smileyFace",
  "heart",
  "lightningBolt",
  "sun",
  "moon",
  "cloud",
  "snip1Rect",
  "snip2SameRect",
  "snip2DiagRect",
  "snipRoundRect",
  "round1Rect",
  "round2SameRect",
  "round2DiagRect",
  "plaque",
  "teardrop",
  "mathPlus",
  "mathMinus",
  "mathMultiply",
  "mathDivide",
  "mathEqual",
  "mathNotEqual",
  "gear6",
  "gear9",
  "funnel",
  "pieWedge",
  "pie",
  "leftCircularArrow",
  "leftRightCircularArrow",
  "swooshArrow",
  "textBox"
];
var OUTLINE_STYLE_CSS_ALIAS_VALUES = ["dashed", "dotted"];
var OUTLINE_STYLE_ATTR_VALUES = [
  ...PRESET_LINE_DASH_VALS,
  ...OUTLINE_STYLE_CSS_ALIAS_VALUES,
  "none"
];
var OUTLINE_ATTR_PRESET_DASHES = {
  solid: "solid",
  dot: "dot",
  dash: "dash",
  lgDash: "lgDash",
  dashDot: "dashDot",
  lgDashDot: "lgDashDot",
  lgDashDotDot: "lgDashDotDot",
  sysDash: "sysDash",
  sysDot: "sysDot",
  sysDashDot: "sysDashDot",
  sysDashDotDot: "sysDashDotDot",
  dashed: "dash",
  dotted: "dot",
  none: "none"
};
var OUTLINE_ATTR_DASHES_BY_VALUE = new Map(Object.entries(OUTLINE_ATTR_PRESET_DASHES));
var presetDashForOutlineAttr = (value) => value === undefined ? undefined : OUTLINE_ATTR_DASHES_BY_VALUE.get(value);
var outlineAttrForDash = (dash) => {
  if (dash === undefined) {
    return;
  }
  return typeof dash === "string" ? dash : "solid";
};
var NUMBER_FORMAT_VALUES = NUMBER_FORMATS;
var COUNTER_FORMAT_VALUES = COUNTER_FORMATS;
var LEVEL_SUFFIX_VALUES = [
  "tab",
  "space",
  "nothing"
];
export {
  CONDITIONAL_STYLE_TYPE_VALUES,
  COUNTER_FORMAT_VALUES,
  EMPHASIS_MARK_VALUES,
  FIELD_TYPE_VALUES,
  FLOATING_TABLE_X_SPEC_VALUES,
  FLOATING_TABLE_Y_SPEC_VALUES,
  FONT_HINT_VALUES,
  FONT_THEME_VALUES,
  FRAME_WRAP_VALUES,
  FRAME_X_ALIGN_VALUES,
  FRAME_Y_ALIGN_VALUES,
  HIGHLIGHT_COLOR_VALUES,
  IMAGE_HORIZONTAL_ALIGNMENT_VALUES,
  IMAGE_HORIZONTAL_RELATIVE_TO_VALUES,
  IMAGE_VERTICAL_ALIGNMENT_VALUES,
  IMAGE_VERTICAL_RELATIVE_TO_VALUES,
  IMAGE_WRAP_TEXT_VALUES,
  IMAGE_WRAP_TYPE_VALUES,
  LEVEL_SUFFIX_VALUES,
  LINE_SPACING_RULE_VALUES,
  NUMBER_FORMAT_VALUES,
  OUTLINE_STYLE_ATTR_VALUES,
  OUTLINE_STYLE_CSS_ALIAS_VALUES,
  PARAGRAPH_ALIGNMENT_VALUES,
  POSITIONAL_TAB_ALIGNMENT_VALUES,
  POSITIONAL_TAB_LEADER_VALUES,
  POSITIONAL_TAB_RELATIVE_TO_VALUES,
  SDT_LOCK_VALUES,
  SDT_TYPE_VALUES,
  SHADING_PATTERN_VALUES,
  SHAPE_TEXT_ANCHOR_VALUES,
  SHAPE_TYPE_VALUES,
  STYLE_TYPE_VALUES,
  TABLE_CELL_VERTICAL_ALIGNMENT_VALUES,
  TABLE_JUSTIFICATION_VALUES,
  TABLE_ROW_HEIGHT_RULE_VALUES,
  TABLE_WIDTH_TYPE_VALUES,
  TAB_LEADER_VALUES,
  TAB_STOP_ALIGNMENT_VALUES,
  TEXT_DIRECTION_VALUES,
  TEXT_EFFECT_VALUES,
  UNDERLINE_STYLE_VALUES,
  normalizeShapeTextAnchor,
  outlineAttrForDash,
  presetDashForOutlineAttr
};
