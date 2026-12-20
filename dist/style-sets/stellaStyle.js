// src/style-sets/stellaStyle.ts
import {
  BODY_TEXT_OUTLINE_LEVEL,
  paragraphNumberingReference
} from "@stll/docx-core/model";
import {
  BUILT_IN_STYLE_NAME,
  builtInHeadingStyleName,
  builtInTableOfContentsStyleName
} from "../docx/builtInStyles.js";
import {
  DOCUMENT_PRESET_VERSION,
  DOCUMENT_STYLE_SET_VERSION
} from "./types.js";
var CLAUSE_NUMBERING_ID = 1;
var DEFINITIONS_NUMBERING_ID = 2;
var RECITALS_NUMBERING_ID = 3;
var PARTIES_NUMBERING_ID = 4;
var BULLET_NUMBERING_ID = 5;
var CLAUSE_ABSTRACT_NUMBERING_ID = 1;
var DEFINITIONS_ABSTRACT_NUMBERING_ID = 2;
var PARENTHETICAL_ABSTRACT_NUMBERING_ID = 3;
var BULLET_ABSTRACT_NUMBERING_ID = 4;
var STELLA_STYLE_SET_NAME = "Stella Style";
var createStellaStyleSet = () => ({
  version: DOCUMENT_STYLE_SET_VERSION,
  name: STELLA_STYLE_SET_NAME,
  initialParagraphStyleId: "BodyText",
  settings: { defaultTabStop: 720 },
  fontTable: {
    fonts: [
      { name: "Arial", family: "swiss", pitch: "variable" },
      { name: "Georgia", family: "roman", pitch: "variable" }
    ]
  },
  styles: {
    docDefaults: {
      rPr: {
        fontFamily: { ascii: "Arial", hAnsi: "Arial", cs: "Arial" },
        fontSize: 20,
        fontSizeCs: 20
      }
    },
    styles: [
      {
        styleId: "Normal",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.normal,
        default: true,
        qFormat: true,
        uiPriority: 0,
        pPr: { alignment: "both", spaceAfter: 240 },
        rPr: {
          fontFamily: { ascii: "Arial", hAnsi: "Arial", cs: "Arial" },
          fontSize: 20,
          fontSizeCs: 20
        }
      },
      {
        styleId: "DefaultParagraphFont",
        type: "character",
        name: BUILT_IN_STYLE_NAME.defaultParagraphFont,
        default: true,
        semiHidden: true,
        unhideWhenUsed: true
      },
      {
        styleId: "BodyText",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.bodyText,
        basedOn: "Normal",
        qFormat: true,
        uiPriority: 1
      },
      {
        styleId: "Title",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.title,
        basedOn: "BodyText",
        next: "BodyText",
        qFormat: true,
        uiPriority: 2,
        pPr: { alignment: "center", keepNext: true, spaceAfter: 360 },
        rPr: { bold: true, fontSize: 32, fontSizeCs: 32 }
      },
      {
        styleId: "TitleWithSubtitle",
        type: "paragraph",
        name: "Title with Subtitle",
        basedOn: "Title",
        next: "Subtitle",
        qFormat: true,
        uiPriority: 3,
        pPr: { spaceAfter: 0 }
      },
      {
        styleId: "Subtitle",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.subtitle,
        basedOn: "Title",
        next: "BodyText",
        qFormat: true,
        uiPriority: 4,
        rPr: {
          fontFamily: { ascii: "Georgia", hAnsi: "Georgia" },
          italic: true,
          color: { rgb: "7F7F7F" }
        }
      },
      {
        styleId: "RecitalsHeading",
        type: "paragraph",
        name: "Recitals Heading",
        basedOn: "BodyText",
        next: "Recital",
        qFormat: true,
        uiPriority: 5,
        pPr: { keepNext: true, outlineLevel: { kind: "heading", level: 0 } },
        rPr: { bold: true }
      },
      {
        styleId: "Recital",
        type: "paragraph",
        name: "Recital",
        basedOn: "BodyText",
        qFormat: true,
        uiPriority: 6,
        pPr: {
          numPr: paragraphNumberingReference({
            numId: RECITALS_NUMBERING_ID,
            ilvl: 0
          })
        }
      },
      {
        styleId: "AgreedTerms",
        type: "paragraph",
        name: "Agreed Terms",
        basedOn: "BodyText",
        next: "ClauseHeading1",
        qFormat: true,
        uiPriority: 7,
        pPr: { keepNext: true, spaceBefore: 240 },
        rPr: { bold: true }
      },
      ...createHeadingStyles(),
      ...createTableOfContentsStyles(),
      ...createClauseStyles(),
      ...createDefinitionStyles(),
      {
        styleId: "Party",
        type: "paragraph",
        name: "Party",
        basedOn: "BodyText",
        qFormat: true,
        uiPriority: 30,
        pPr: {
          numPr: paragraphNumberingReference({
            numId: PARTIES_NUMBERING_ID,
            ilvl: 0
          })
        }
      },
      {
        styleId: "ListParagraph",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.listParagraph,
        basedOn: "BodyText",
        qFormat: true,
        uiPriority: 31,
        pPr: {
          numPr: paragraphNumberingReference({
            numId: BULLET_NUMBERING_ID,
            ilvl: 0
          })
        }
      },
      {
        styleId: "TableText",
        type: "paragraph",
        name: "Table Text",
        basedOn: "Normal",
        qFormat: true,
        uiPriority: 32,
        pPr: { spaceAfter: 0 }
      },
      {
        styleId: "ScheduleHeading",
        type: "paragraph",
        name: "Schedule Heading",
        basedOn: "Title",
        next: "BodyText",
        qFormat: true,
        uiPriority: 33,
        pPr: {
          pageBreakBefore: true,
          keepNext: true,
          spaceAfter: 240,
          outlineLevel: { kind: "heading", level: 0 }
        }
      },
      {
        styleId: "FootnoteText",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.footnoteText,
        basedOn: "Normal",
        link: "FootnoteTextChar",
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99,
        pPr: { spaceAfter: 0 },
        rPr: { fontSize: 18, fontSizeCs: 18 }
      },
      {
        styleId: "FootnoteTextChar",
        type: "character",
        name: BUILT_IN_STYLE_NAME.footnoteTextChar,
        basedOn: "DefaultParagraphFont",
        link: "FootnoteText",
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99,
        rPr: { fontSize: 18, fontSizeCs: 18 }
      },
      {
        styleId: "FootnoteReference",
        type: "character",
        name: BUILT_IN_STYLE_NAME.footnoteReference,
        basedOn: "DefaultParagraphFont",
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99,
        rPr: { vertAlign: "superscript" }
      },
      {
        styleId: "EndnoteText",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.endnoteText,
        basedOn: "Normal",
        link: "EndnoteTextChar",
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99,
        pPr: { spaceAfter: 0 },
        rPr: { fontSize: 18, fontSizeCs: 18 }
      },
      {
        styleId: "EndnoteTextChar",
        type: "character",
        name: BUILT_IN_STYLE_NAME.endnoteTextChar,
        basedOn: "DefaultParagraphFont",
        link: "EndnoteText",
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99,
        rPr: { fontSize: 18, fontSizeCs: 18 }
      },
      {
        styleId: "EndnoteReference",
        type: "character",
        name: BUILT_IN_STYLE_NAME.endnoteReference,
        basedOn: "DefaultParagraphFont",
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99,
        rPr: { vertAlign: "superscript" }
      },
      {
        styleId: "Footer",
        type: "paragraph",
        name: BUILT_IN_STYLE_NAME.footer,
        basedOn: "Normal",
        pPr: { alignment: "right", spaceAfter: 0 },
        rPr: { color: { rgb: "7F7F7F" }, fontSize: 18, fontSizeCs: 18 }
      },
      {
        styleId: "Hyperlink",
        type: "character",
        name: BUILT_IN_STYLE_NAME.hyperlink,
        basedOn: "DefaultParagraphFont",
        unhideWhenUsed: true,
        uiPriority: 99,
        rPr: { color: { rgb: "0563C1" }, underline: { style: "single" } }
      },
      {
        styleId: "TableNormal",
        type: "table",
        name: BUILT_IN_STYLE_NAME.normalTable,
        default: true,
        semiHidden: true,
        unhideWhenUsed: true,
        uiPriority: 99
      },
      {
        styleId: "TableGrid",
        type: "table",
        name: BUILT_IN_STYLE_NAME.tableGrid,
        basedOn: "TableNormal",
        qFormat: true,
        uiPriority: 59,
        tblPr: {
          borders: {
            top: { style: "single", size: 4, color: { rgb: "BFBFBF" } },
            left: { style: "single", size: 4, color: { rgb: "BFBFBF" } },
            bottom: { style: "single", size: 4, color: { rgb: "BFBFBF" } },
            right: { style: "single", size: 4, color: { rgb: "BFBFBF" } },
            insideH: { style: "single", size: 4, color: { rgb: "BFBFBF" } },
            insideV: { style: "single", size: 4, color: { rgb: "BFBFBF" } }
          }
        }
      }
    ]
  },
  numbering: createLegalNumbering()
});
var createStellaStyleDocumentPreset = () => ({
  version: DOCUMENT_PRESET_VERSION,
  name: STELLA_STYLE_SET_NAME,
  styleSet: createStellaStyleSet(),
  sectionProperties: {
    pageWidth: 11906,
    pageHeight: 16838,
    orientation: "portrait",
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1440,
    marginRight: 1440,
    headerDistance: 708,
    footerDistance: 708,
    gutter: 0,
    columnCount: 1,
    columnSpace: 708,
    equalWidth: true,
    sectionStart: "nextPage",
    verticalAlign: "top"
  }
});
var createHeadingStyles = () => {
  const levels = [
    { styleId: "Heading1", level: 0, fontSize: 28, spaceBefore: 360 },
    { styleId: "Heading2", level: 1, fontSize: 24, spaceBefore: 240 },
    { styleId: "Heading3", level: 2, fontSize: 22, spaceBefore: 240 },
    { styleId: "Heading4", level: 3, fontSize: 20, spaceBefore: 120 },
    { styleId: "Heading5", level: 4, fontSize: 20, spaceBefore: 120 },
    { styleId: "Heading6", level: 5, fontSize: 20, spaceBefore: 120 }
  ];
  return levels.map(({ styleId, level, fontSize, spaceBefore }) => ({
    styleId,
    type: "paragraph",
    name: builtInHeadingStyleName(level),
    basedOn: "Normal",
    next: "BodyText",
    qFormat: true,
    uiPriority: 9,
    pPr: {
      keepNext: true,
      keepLines: true,
      spaceBefore,
      spaceAfter: 120,
      outlineLevel: { kind: "heading", level }
    },
    rPr: { bold: true, fontSize, fontSizeCs: fontSize }
  }));
};
var createTableOfContentsStyles = () => {
  const levels = [
    { styleId: "TOC1", name: builtInTableOfContentsStyleName(1), indent: 0 },
    {
      styleId: "TOC2",
      name: builtInTableOfContentsStyleName(2),
      indent: 220
    },
    {
      styleId: "TOC3",
      name: builtInTableOfContentsStyleName(3),
      indent: 440
    }
  ];
  return [
    {
      styleId: "TOCHeading",
      type: "paragraph",
      name: BUILT_IN_STYLE_NAME.tocHeading,
      basedOn: "Heading1",
      next: "BodyText",
      unhideWhenUsed: true,
      uiPriority: 39,
      pPr: { outlineLevel: BODY_TEXT_OUTLINE_LEVEL }
    },
    ...levels.map(({ styleId, name, indent }) => ({
      styleId,
      type: "paragraph",
      name,
      basedOn: "Normal",
      next: "Normal",
      unhideWhenUsed: true,
      uiPriority: 39,
      pPr: { indentLeft: indent, spaceAfter: 100 }
    }))
  ];
};
var createClauseStyles = () => {
  const levels = [
    {
      styleId: "ClauseHeading1",
      name: "Clause Heading",
      level: 0,
      bold: true,
      next: "ClauseParagraph1"
    },
    {
      styleId: "ClauseParagraph1",
      name: "Clause 1.1",
      level: 1,
      bold: false,
      next: "ClauseParagraph1"
    },
    {
      styleId: "ClauseParagraph2",
      name: "Clause (a)",
      level: 2,
      bold: false,
      next: "ClauseParagraph2"
    },
    {
      styleId: "ClauseParagraph3",
      name: "Clause (i)",
      level: 3,
      bold: false,
      next: "ClauseParagraph3"
    },
    {
      styleId: "ClauseParagraph4",
      name: "Clause (A)",
      level: 4,
      bold: false,
      next: "ClauseParagraph4"
    }
  ];
  return levels.map(({ styleId, name, level, bold, next }) => {
    const style = {
      styleId,
      type: "paragraph",
      name,
      basedOn: "BodyText",
      next,
      qFormat: true,
      uiPriority: 10 + level,
      pPr: {
        numPr: paragraphNumberingReference({
          numId: CLAUSE_NUMBERING_ID,
          ilvl: level
        }),
        keepNext: level < 2,
        spaceBefore: clauseSpaceBefore(level),
        outlineLevel: level === 0 ? { kind: "heading", level: 0 } : BODY_TEXT_OUTLINE_LEVEL
      }
    };
    if (bold) {
      return Object.assign(style, { rPr: { bold: true } });
    }
    return style;
  });
};
var clauseSpaceBefore = (level) => {
  if (level === 0) {
    return 360;
  }
  return 0;
};
var createDefinitionStyles = () => {
  const levels = [
    { styleId: "Definition1", name: "Definition (a)", level: 0 },
    { styleId: "Definition2", name: "Definition (i)", level: 1 },
    { styleId: "Definition3", name: "Definition (A)", level: 2 }
  ];
  return levels.map(({ styleId, name, level }) => ({
    styleId,
    type: "paragraph",
    name,
    basedOn: "BodyText",
    qFormat: true,
    uiPriority: 20 + level,
    pPr: {
      numPr: paragraphNumberingReference({
        numId: DEFINITIONS_NUMBERING_ID,
        ilvl: level
      })
    }
  }));
};
var createLegalNumbering = () => ({
  abstractNums: [
    {
      abstractNumId: CLAUSE_ABSTRACT_NUMBERING_ID,
      multiLevelType: "multilevel",
      levels: [
        legalLevel(0, "decimal", "%1", 567, 567, true),
        legalLevel(1, "decimal", "%1.%2", 567, 567, true),
        legalLevel(2, "lowerLetter", "(%3)", 1134, 567),
        legalLevel(3, "lowerRoman", "(%4)", 1701, 567),
        legalLevel(4, "upperLetter", "(%5)", 2268, 567)
      ]
    },
    {
      abstractNumId: DEFINITIONS_ABSTRACT_NUMBERING_ID,
      multiLevelType: "multilevel",
      levels: [
        legalLevel(0, "lowerLetter", "(%1)", 720, 360),
        legalLevel(1, "lowerRoman", "(%2)", 1440, 360),
        legalLevel(2, "upperLetter", "(%3)", 2160, 360)
      ]
    },
    {
      abstractNumId: PARENTHETICAL_ABSTRACT_NUMBERING_ID,
      multiLevelType: "singleLevel",
      levels: [legalLevel(0, "upperLetter", "(%1)", 720, 360)]
    },
    {
      abstractNumId: BULLET_ABSTRACT_NUMBERING_ID,
      multiLevelType: "singleLevel",
      levels: [legalLevel(0, "bullet", "•", 720, 360)]
    }
  ],
  nums: [
    { numId: CLAUSE_NUMBERING_ID, abstractNumId: CLAUSE_ABSTRACT_NUMBERING_ID },
    {
      numId: DEFINITIONS_NUMBERING_ID,
      abstractNumId: DEFINITIONS_ABSTRACT_NUMBERING_ID
    },
    {
      numId: RECITALS_NUMBERING_ID,
      abstractNumId: PARENTHETICAL_ABSTRACT_NUMBERING_ID
    },
    {
      numId: PARTIES_NUMBERING_ID,
      abstractNumId: PARENTHETICAL_ABSTRACT_NUMBERING_ID
    },
    { numId: BULLET_NUMBERING_ID, abstractNumId: BULLET_ABSTRACT_NUMBERING_ID }
  ]
});
var legalLevel = (ilvl, numFmt, lvlText, indentLeft, hangingIndent, isLegal = false) => ({
  ilvl,
  start: 1,
  numFmt,
  lvlText,
  suffix: "tab",
  ...isLegal ? { isLgl: true } : {},
  pPr: {
    indentLeft,
    indentFirstLine: hangingIndent,
    hangingIndent: true
  }
});
export {
  STELLA_STYLE_SET_NAME,
  createStellaStyleDocumentPreset,
  createStellaStyleSet
};
