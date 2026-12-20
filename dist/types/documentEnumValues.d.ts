import { type PresetLineDashVal, type PresetLineDashValue } from "@stll/docx-core/model";
import type { ShapeTextBody } from "./document.js";
export declare const SHAPE_TEXT_ANCHOR_VALUES: readonly [
    "top",
    "middle",
    "bottom",
    "distributed",
    "justified"
];
export declare const normalizeShapeTextAnchor: (value: unknown) => ShapeTextBody["anchor"] | undefined;
export declare const UNDERLINE_STYLE_VALUES: readonly [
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
export declare const HIGHLIGHT_COLOR_VALUES: readonly [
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
export declare const TEXT_EFFECT_VALUES: readonly [
    "none",
    "blinkBackground",
    "lights",
    "antsBlack",
    "antsRed",
    "shimmer",
    "sparkle"
];
export declare const EMPHASIS_MARK_VALUES: readonly [
    "none",
    "dot",
    "comma",
    "circle",
    "underDot"
];
export declare const FONT_THEME_VALUES: readonly [
    "majorAscii",
    "majorHAnsi",
    "majorEastAsia",
    "majorBidi",
    "minorAscii",
    "minorHAnsi",
    "minorEastAsia",
    "minorBidi"
];
export declare const FONT_HINT_VALUES: readonly ["default", "eastAsia", "cs"];
/**
 * `ST_Jc`, from the schema rather than spelled here: the hand-written list
 * omitted `start`, `end` and `numTab`, and every one of them was dropped at
 * parse time.
 */
export declare const PARAGRAPH_ALIGNMENT_VALUES: readonly [
    "start",
    "center",
    "end",
    "both",
    "mediumKashida",
    "distribute",
    "numTab",
    "highKashida",
    "lowKashida",
    "thaiDistribute",
    "left",
    "right"
];
export declare const LINE_SPACING_RULE_VALUES: readonly ["auto", "exact", "atLeast"];
/**
 * `ST_TabJc`, from the schema: the hand-written list omitted `start` and
 * `end`, and a tab stop declared with either lost its alignment on save.
 */
export declare const TAB_STOP_ALIGNMENT_VALUES: readonly [
    "clear",
    "start",
    "center",
    "end",
    "decimal",
    "bar",
    "num",
    "left",
    "right"
];
export declare const TAB_LEADER_VALUES: readonly [
    "none",
    "dot",
    "hyphen",
    "underscore",
    "heavy",
    "middleDot"
];
export declare const POSITIONAL_TAB_RELATIVE_TO_VALUES: readonly ["margin", "indent"];
export declare const POSITIONAL_TAB_ALIGNMENT_VALUES: readonly [
    "left",
    "center",
    "right"
];
export declare const POSITIONAL_TAB_LEADER_VALUES: readonly [
    "none",
    "dot",
    "hyphen",
    "underscore",
    "middleDot"
];
export declare const FRAME_X_ALIGN_VALUES: readonly [
    "left",
    "center",
    "right",
    "inside",
    "outside"
];
export declare const FRAME_Y_ALIGN_VALUES: readonly [
    "top",
    "center",
    "bottom",
    "inside",
    "outside",
    "inline"
];
export declare const FRAME_WRAP_VALUES: readonly [
    "around",
    "auto",
    "none",
    "notBeside",
    "through",
    "tight"
];
export declare const SDT_LOCK_VALUES: readonly [
    "sdtLocked",
    "contentLocked",
    "sdtContentLocked",
    "unlocked"
];
export declare const SDT_TYPE_VALUES: readonly [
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
export declare const FIELD_TYPE_VALUES: readonly [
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
export declare const STYLE_TYPE_VALUES: readonly [
    "paragraph",
    "character",
    "numbering",
    "table"
];
export declare const CONDITIONAL_STYLE_TYPE_VALUES: readonly [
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
export declare const TABLE_WIDTH_TYPE_VALUES: readonly ["auto", "dxa", "nil", "pct"];
/**
 * `ST_JcTable`, from the schema: the hand-written list omitted `start` and
 * `end`, so a table written with either read as having no placement at all.
 */
export declare const TABLE_JUSTIFICATION_VALUES: readonly [
    "center",
    "end",
    "left",
    "right",
    "start"
];
export declare const TABLE_ROW_HEIGHT_RULE_VALUES: readonly [
    "auto",
    "atLeast",
    "exact"
];
export declare const TABLE_CELL_VERTICAL_ALIGNMENT_VALUES: readonly [
    "top",
    "center",
    "bottom"
];
/**
 * `ST_TextDirection`, from the schema: the hand-written list omitted `lrTb`,
 * `lrTbV` and `tbLrV`, so a cell written with one read as the table's flow and
 * saved without a `w:textDirection`.
 */
export declare const TEXT_DIRECTION_VALUES: readonly [
    "tb",
    "rl",
    "lr",
    "tbV",
    "rlV",
    "lrV",
    "btLr",
    "lrTb",
    "lrTbV",
    "tbLrV",
    "tbRl",
    "tbRlV"
];
export declare const SHADING_PATTERN_VALUES: readonly [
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
export declare const FLOATING_TABLE_X_SPEC_VALUES: readonly [
    "left",
    "center",
    "right",
    "inside",
    "outside"
];
export declare const FLOATING_TABLE_Y_SPEC_VALUES: readonly [
    "top",
    "center",
    "bottom",
    "inside",
    "outside",
    "inline"
];
export declare const IMAGE_WRAP_TYPE_VALUES: readonly [
    "inline",
    "square",
    "tight",
    "through",
    "topAndBottom",
    "behind",
    "inFront"
];
export declare const IMAGE_HORIZONTAL_RELATIVE_TO_VALUES: readonly [
    "character",
    "column",
    "insideMargin",
    "leftMargin",
    "margin",
    "outsideMargin",
    "page",
    "rightMargin"
];
export declare const IMAGE_HORIZONTAL_ALIGNMENT_VALUES: readonly [
    "left",
    "right",
    "center",
    "inside",
    "outside"
];
export declare const IMAGE_VERTICAL_RELATIVE_TO_VALUES: readonly [
    "insideMargin",
    "line",
    "margin",
    "outsideMargin",
    "page",
    "paragraph",
    "topMargin",
    "bottomMargin"
];
export declare const IMAGE_VERTICAL_ALIGNMENT_VALUES: readonly [
    "top",
    "bottom",
    "center",
    "inside",
    "outside"
];
export declare const IMAGE_WRAP_TEXT_VALUES: readonly [
    "bothSides",
    "left",
    "right",
    "largest"
];
/**
 * All `<a:prstGeom prst="...">` values recognised by OOXML
 * (ECMA-376 Part 1 §20.1.10.55 ST_ShapeType).
 *
 * Folio's phase-1 renderer only draws a subset (rect, roundRect, ellipse,
 * line, basic arrows); presets outside the subset round-trip via the model
 * but render as a fallback rectangle. Listing every value here keeps
 * `parseShape` strictly typed: any unknown string from a malformed DOCX is
 * narrowed to `undefined` by `narrowEnum` and falls back to `rect`, while
 * known phase-2/3 presets keep their identity for serialization.
 */
export declare const SHAPE_TYPE_VALUES: readonly [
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
/**
 * CSS border-style names folio historically stored on `outlineStyle`. They are
 * NOT part of OOXML `ST_PresetLineDashVal`; they exist only because the node
 * kept CSS values. This tuple is the single source of truth for which aliases
 * are accepted, and {@link OUTLINE_ATTR_PRESET_DASHES} is total over the
 * vocabulary they help build, so an alias cannot be listed without a dash.
 * eigenpal #694.
 */
export declare const OUTLINE_STYLE_CSS_ALIAS_VALUES: readonly ["dashed", "dotted"];
export type OutlineStyleCssAlias = (typeof OUTLINE_STYLE_CSS_ALIAS_VALUES)[number];
/**
 * Allowed `outlineStyle` values for the shape / text-box ProseMirror attribute:
 * the complete OOXML `ST_PresetLineDashVal` set ({@link PRESET_LINE_DASH_VALS},
 * derived from the committed schema graph), the folio CSS aliases
 * ({@link OUTLINE_STYLE_CSS_ALIAS_VALUES}), and the `"none"`
 * sentinel — an explicit "no outline" the author can choose, distinct from an
 * unset style (which falls back to the node default). The DOCX serializer
 * suppresses the `<a:ln>` element for `"none"` and maps the aliases to OOXML, so
 * every accepted value round-trips. All three groups are kept valid (not
 * stripped) so loading a document that persisted any of them does not fail
 * validation. eigenpal #694.
 */
export declare const OUTLINE_STYLE_ATTR_VALUES: readonly [
    "solid",
    "dot",
    "dash",
    "lgDash",
    "dashDot",
    "lgDashDot",
    "lgDashDotDot",
    "sysDash",
    "sysDot",
    "sysDashDot",
    "sysDashDotDot",
    "dashed",
    "dotted",
    "none"
];
/**
 * A shape/text-box outline dash style, a folio CSS alias, or `"none"` for an
 * explicit no-outline.
 */
export type OutlineStyleAttr = (typeof OUTLINE_STYLE_ATTR_VALUES)[number];
/**
 * The dash an `outlineStyle` attribute names, `"none"` for the sentinel, or
 * `undefined` for a value outside the attribute's vocabulary.
 */
export declare const presetDashForOutlineAttr: (value: string | undefined) => PresetLineDashVal | "none" | undefined;
/**
 * The `outlineStyle` attribute a parsed dash travels on.
 *
 * The attribute's vocabulary is closed, so a `@val` the schema does not
 * declare cannot ride the node; it reaches the editor as the plain line it
 * paints. The authored token still survives a parse and save that does not
 * rebuild the outline, because the serializer replays `ShapeOutline.rawXml`.
 */
export declare const outlineAttrForDash: (dash: PresetLineDashValue | undefined) => OutlineStyleAttr | undefined;
/**
 * `ST_NumberFormat`, from the schema: the hand-written list omitted
 * `bahtText`, `dollarText` and `custom`, and carried three `decimalZeroN`
 * members the format does not declare at all.
 */
export declare const NUMBER_FORMAT_VALUES: readonly [
    "decimal",
    "upperRoman",
    "lowerRoman",
    "upperLetter",
    "lowerLetter",
    "ordinal",
    "cardinalText",
    "ordinalText",
    "hex",
    "chicago",
    "ideographDigital",
    "japaneseCounting",
    "aiueo",
    "iroha",
    "decimalFullWidth",
    "decimalHalfWidth",
    "japaneseLegal",
    "japaneseDigitalTenThousand",
    "decimalEnclosedCircle",
    "decimalFullWidth2",
    "aiueoFullWidth",
    "irohaFullWidth",
    "decimalZero",
    "bullet",
    "ganada",
    "chosung",
    "decimalEnclosedFullstop",
    "decimalEnclosedParen",
    "decimalEnclosedCircleChinese",
    "ideographEnclosedCircle",
    "ideographTraditional",
    "ideographZodiac",
    "ideographZodiacTraditional",
    "taiwaneseCounting",
    "ideographLegalTraditional",
    "taiwaneseCountingThousand",
    "taiwaneseDigital",
    "chineseCounting",
    "chineseLegalSimplified",
    "chineseCountingThousand",
    "koreanDigital",
    "koreanCounting",
    "koreanLegal",
    "koreanDigital2",
    "vietnameseCounting",
    "russianLower",
    "russianUpper",
    "none",
    "numberInDash",
    "hebrew1",
    "hebrew2",
    "arabicAlpha",
    "arabicAbjad",
    "hindiVowels",
    "hindiConsonants",
    "hindiNumbers",
    "hindiCounting",
    "thaiLetters",
    "thaiNumbers",
    "thaiCounting",
    "bahtText",
    "dollarText",
    "custom"
];
/** What a marker may count in, which is wider than what a `w:numFmt` may say. */
export declare const COUNTER_FORMAT_VALUES: readonly [
    "decimal",
    "upperRoman",
    "lowerRoman",
    "upperLetter",
    "lowerLetter",
    "ordinal",
    "cardinalText",
    "ordinalText",
    "hex",
    "chicago",
    "ideographDigital",
    "japaneseCounting",
    "aiueo",
    "iroha",
    "decimalFullWidth",
    "decimalHalfWidth",
    "japaneseLegal",
    "japaneseDigitalTenThousand",
    "decimalEnclosedCircle",
    "decimalFullWidth2",
    "aiueoFullWidth",
    "irohaFullWidth",
    "decimalZero",
    "bullet",
    "ganada",
    "chosung",
    "decimalEnclosedFullstop",
    "decimalEnclosedParen",
    "decimalEnclosedCircleChinese",
    "ideographEnclosedCircle",
    "ideographTraditional",
    "ideographZodiac",
    "ideographZodiacTraditional",
    "taiwaneseCounting",
    "ideographLegalTraditional",
    "taiwaneseCountingThousand",
    "taiwaneseDigital",
    "chineseCounting",
    "chineseLegalSimplified",
    "chineseCountingThousand",
    "koreanDigital",
    "koreanCounting",
    "koreanLegal",
    "koreanDigital2",
    "vietnameseCounting",
    "russianLower",
    "russianUpper",
    "none",
    "numberInDash",
    "hebrew1",
    "hebrew2",
    "arabicAlpha",
    "arabicAbjad",
    "hindiVowels",
    "hindiConsonants",
    "hindiNumbers",
    "hindiCounting",
    "thaiLetters",
    "thaiNumbers",
    "thaiCounting",
    "bahtText",
    "dollarText",
    "custom",
    "decimalZero3",
    "decimalZero4",
    "decimalZero5"
];
export declare const LEVEL_SUFFIX_VALUES: readonly ["tab", "space", "nothing"];
