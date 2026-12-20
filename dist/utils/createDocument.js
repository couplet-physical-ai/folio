// src/utils/createDocument.ts
import { panic } from "better-result";
import {
  DOCX_CONFORMANCE_CLASSES,
  headingOutlineLevel,
  paragraphSpacingExplicit
} from "@stll/docx-core/model";
import {
  BUILT_IN_STYLE_NAME,
  builtInHeadingStyleName
} from "../docx/builtInStyles.js";
import { BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID } from "../docx/defaultParagraphStyle.js";
import { createParseWarningCollector } from "../docx/parseContext.js";
import { formatParseWarnings } from "../docx/parseWarningMessage.js";
import { DEFAULT_TAB_STOP_TWIPS } from "../docx/settingsParser.js";
import {
  normalizeDocumentStyleSet,
  STYLE_SET_PART
} from "../style-sets/styleSetNormalization.js";
import {
  DOCUMENT_PRESET_VERSION
} from "../style-sets/types.js";
import { generateHexId } from "./hexId.js";
var NEW_DOCUMENT_COMPATIBILITY_MODE = 15;
function getDefaultStyles() {
  return [
    {
      styleId: "Normal",
      type: "paragraph",
      name: BUILT_IN_STYLE_NAME.normal,
      default: true,
      qFormat: true,
      uiPriority: 0,
      rPr: {
        fontSize: 22,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        lineSpacing: 276
      }
    },
    {
      styleId: "Title",
      type: "paragraph",
      name: BUILT_IN_STYLE_NAME.title,
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 10,
      rPr: {
        fontSize: 52,
        bold: true,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        lineSpacing: 240
      }
    },
    {
      styleId: "Subtitle",
      type: "paragraph",
      name: BUILT_IN_STYLE_NAME.subtitle,
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 11,
      rPr: {
        fontSize: 30,
        color: { rgb: "666666" },
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        lineSpacing: 240
      }
    },
    {
      styleId: "Heading1",
      type: "paragraph",
      name: builtInHeadingStyleName(0),
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 9,
      rPr: {
        fontSize: 40,
        bold: true,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        spaceBefore: 400,
        spaceAfter: 120,
        lineSpacing: 240,
        outlineLevel: { kind: "heading", level: 0 }
      }
    },
    {
      styleId: "Heading2",
      type: "paragraph",
      name: builtInHeadingStyleName(1),
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 9,
      rPr: {
        fontSize: 32,
        bold: true,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        spaceBefore: 360,
        spaceAfter: 80,
        lineSpacing: 240,
        outlineLevel: { kind: "heading", level: 1 }
      }
    },
    {
      styleId: "Heading3",
      type: "paragraph",
      name: builtInHeadingStyleName(2),
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 9,
      rPr: {
        fontSize: 28,
        bold: true,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        spaceBefore: 320,
        spaceAfter: 80,
        lineSpacing: 240,
        outlineLevel: { kind: "heading", level: 2 }
      }
    },
    {
      styleId: "Heading4",
      type: "paragraph",
      name: builtInHeadingStyleName(3),
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 9,
      rPr: {
        fontSize: 24,
        bold: true,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        spaceBefore: 280,
        spaceAfter: 80,
        lineSpacing: 240,
        outlineLevel: { kind: "heading", level: 3 }
      }
    },
    {
      styleId: "Heading5",
      type: "paragraph",
      name: builtInHeadingStyleName(4),
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 9,
      rPr: {
        fontSize: 22,
        bold: true,
        fontFamily: { ascii: "Arial", hAnsi: "Arial" }
      },
      pPr: {
        spaceBefore: 240,
        spaceAfter: 80,
        lineSpacing: 240,
        outlineLevel: { kind: "heading", level: 4 }
      }
    },
    {
      styleId: "Heading6",
      type: "paragraph",
      name: builtInHeadingStyleName(5),
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 9,
      rPr: {
        fontSize: 22,
        bold: true,
        color: { rgb: "595959" },
        fontFamily: { ascii: "Arial", hAnsi: "Arial" }
      },
      pPr: {
        spaceBefore: 240,
        spaceAfter: 80,
        lineSpacing: 240,
        outlineLevel: { kind: "heading", level: 5 }
      }
    },
    {
      styleId: "TableNormal",
      type: "table",
      name: BUILT_IN_STYLE_NAME.normalTable,
      uiPriority: 99,
      semiHidden: true,
      unhideWhenUsed: true
    },
    {
      styleId: "TableGrid",
      type: "table",
      name: BUILT_IN_STYLE_NAME.tableGrid,
      basedOn: "TableNormal",
      uiPriority: 39,
      tblPr: {
        borders: {
          top: { style: "single", size: 4, space: 0 },
          bottom: { style: "single", size: 4, space: 0 },
          left: { style: "single", size: 4, space: 0 },
          right: { style: "single", size: 4, space: 0 },
          insideH: { style: "single", size: 4, space: 0 },
          insideV: { style: "single", size: 4, space: 0 }
        }
      }
    },
    {
      styleId: "Quote",
      type: "paragraph",
      name: BUILT_IN_STYLE_NAME.quote,
      basedOn: "Normal",
      next: "Normal",
      qFormat: true,
      uiPriority: 29,
      rPr: {
        italic: true,
        color: { rgb: "404040" }
      },
      pPr: {
        indentLeft: 720,
        indentRight: 720,
        spaceBefore: 160,
        spaceAfter: 160,
        lineSpacing: 240
      }
    }
  ];
}
var defaultHeadingStyle = (styleId) => {
  const level = /^Heading(?<level>[1-9])$/u.exec(styleId)?.groups?.["level"];
  if (level === undefined)
    return;
  const defaults = getDefaultStyles();
  const template = defaults.find((style) => style.styleId === (Number(level) <= 6 ? styleId : "Heading6"));
  const outlineLevel = Number(level) - 1;
  const outline = headingOutlineLevel(outlineLevel);
  if (template === undefined || outline === undefined)
    return panic("The default heading template is missing.");
  const pPr = { ...template.pPr, outlineLevel: outline };
  const spacingExplicit = paragraphSpacingExplicit(pPr);
  return {
    ...template,
    styleId,
    name: builtInHeadingStyleName(outlineLevel),
    pPr: {
      ...pPr,
      ...spacingExplicit === undefined ? {} : { spacingExplicit }
    }
  };
};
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
function createEmptyDocument(options = {}) {
  const suppliedStyleSet = options.preset?.styleSet ?? options.styleSet;
  if (options.preset?.version !== undefined && options.preset.version !== DOCUMENT_PRESET_VERSION) {
    return panic(`Unsupported document preset version: ${options.preset.version}`);
  }
  const { context: styleSetContext, warnings: styleSetWarnings } = createParseWarningCollector(STYLE_SET_PART);
  const styleSet = suppliedStyleSet === undefined ? undefined : normalizeDocumentStyleSet(suppliedStyleSet, styleSetContext);
  const sectionProps = structuredClone(options.preset?.sectionProperties ?? getDefaultSectionProperties());
  if (options.pageWidth !== undefined) {
    sectionProps.pageWidth = Math.round(options.pageWidth);
  }
  if (options.pageHeight !== undefined) {
    sectionProps.pageHeight = Math.round(options.pageHeight);
  }
  if (options.orientation !== undefined) {
    sectionProps.orientation = options.orientation;
  }
  if (options.marginTop !== undefined) {
    sectionProps.marginTop = Math.round(options.marginTop);
  }
  if (options.marginBottom !== undefined) {
    sectionProps.marginBottom = Math.round(options.marginBottom);
  }
  if (options.marginLeft !== undefined) {
    sectionProps.marginLeft = Math.round(options.marginLeft);
  }
  if (options.marginRight !== undefined) {
    sectionProps.marginRight = Math.round(options.marginRight);
  }
  const initialText = options.initialText ?? "";
  const textContent = {
    type: "text",
    text: initialText
  };
  const run = {
    type: "run",
    content: initialText ? [textContent] : [],
    formatting: {}
  };
  const paragraph = {
    type: "paragraph",
    paraId: generateHexId(),
    content: [run],
    formatting: {
      styleId: styleSet?.initialParagraphStyleId ?? BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID
    }
  };
  const documentBody = {
    content: [paragraph],
    finalSectionProperties: sectionProps
  };
  const defaultStyleDefinitions = {
    docDefaults: {
      rPr: {
        fontSize: 22,
        fontFamily: {
          ascii: "Arial",
          hAnsi: "Arial"
        }
      },
      pPr: {
        lineSpacing: 276
      }
    },
    styles: getDefaultStyles()
  };
  const docxPackage = {
    conformanceClass: DOCX_CONFORMANCE_CLASSES.TRANSITIONAL,
    document: documentBody,
    relationships: new Map,
    styles: structuredClone(styleSet?.styles ?? defaultStyleDefinitions)
  };
  if (styleSet?.numbering) {
    docxPackage.numbering = structuredClone(styleSet.numbering);
  }
  if (styleSet?.theme) {
    docxPackage.theme = structuredClone(styleSet.theme);
  }
  if (styleSet?.fontTable) {
    docxPackage.fontTable = structuredClone(styleSet.fontTable);
  }
  const settings = styleSet?.settings ? structuredClone(styleSet.settings) : { defaultTabStop: DEFAULT_TAB_STOP_TWIPS };
  settings.compatibilityMode ??= NEW_DOCUMENT_COMPATIBILITY_MODE;
  docxPackage.settings = settings;
  const parseWarnings = styleSetWarnings();
  const document = {
    package: docxPackage,
    templateVariables: [],
    warnings: formatParseWarnings(parseWarnings)
  };
  if (parseWarnings.length > 0) {
    document.parseWarnings = parseWarnings;
  }
  return document;
}
function createDocumentWithText(text, options = {}) {
  return createEmptyDocument({ ...options, initialText: text });
}
export {
  createDocumentWithText,
  createEmptyDocument,
  defaultHeadingStyle
};
