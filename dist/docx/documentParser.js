// src/docx/documentParser.ts
import { panic } from "better-result";
import { markMisplacedAutomaticNoteMarks } from "./automaticNoteMarkImport.js";
import { parseBlockContent } from "./blockContentParser.js";
import { getParagraphText } from "./paragraphParser.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import {
  getDefaultSectionProperties,
  parseSectionProperties
} from "./sectionParser.js";
import { parseThemeColorAttribute } from "./themeColorAttribute.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  collectXmlnsDeclarations,
  findChild,
  findChildByNamespaceUri,
  getAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var TEMPLATE_VARIABLE_REGEX = /\{(?<name>[a-zA-Z_][a-zA-Z0-9_\-.]*)\}/gu;
function extractTemplateVariables(text) {
  const variables = [];
  let match;
  TEMPLATE_VARIABLE_REGEX.lastIndex = 0;
  while ((match = TEMPLATE_VARIABLE_REGEX.exec(text)) !== null) {
    const varName = match.groups["name"].trim();
    if (varName && !variables.includes(varName)) {
      variables.push(varName);
    }
  }
  return variables;
}
function extractAllTemplateVariables(content) {
  const variables = [];
  for (const block of content) {
    if (block.type === "paragraph") {
      const text = getParagraphText(block);
      const vars = extractTemplateVariables(text);
      for (const v of vars) {
        if (!variables.includes(v)) {
          variables.push(v);
        }
      }
    } else if (block.type === "table") {
      const tableVars = extractTableVariables(block);
      for (const v of tableVars) {
        if (!variables.includes(v)) {
          variables.push(v);
        }
      }
    } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      for (const v of extractAllTemplateVariables(block.content)) {
        if (!variables.includes(v)) {
          variables.push(v);
        }
      }
    }
  }
  return variables;
}
function extractTableVariables(table) {
  const variables = [];
  for (const row of table.rows) {
    for (const cell of row.cells) {
      for (const cellContent of cell.content) {
        if (cellContent.type === "paragraph") {
          const text = getParagraphText(cellContent);
          const vars = extractTemplateVariables(text);
          for (const v of vars) {
            if (!variables.includes(v)) {
              variables.push(v);
            }
          }
        } else if (cellContent.type === "table") {
          const nestedVars = extractTableVariables(cellContent);
          for (const v of nestedVars) {
            if (!variables.includes(v)) {
              variables.push(v);
            }
          }
        } else if (cellContent.type === "blockSdt" || cellContent.type === "blockCustomXml") {
          for (const v of extractAllTemplateVariables(cellContent.content)) {
            if (!variables.includes(v)) {
              variables.push(v);
            }
          }
        }
      }
    }
  }
  return variables;
}
function buildSections(content, finalSectPr) {
  const sections = [];
  let currentSectionContent = [];
  for (const block of content) {
    currentSectionContent.push(block);
    if (block.type === "paragraph" && block.sectionProperties) {
      sections.push({
        properties: block.sectionProperties,
        content: currentSectionContent
      });
      currentSectionContent = [];
    }
  }
  if (currentSectionContent.length > 0 || sections.length === 0) {
    sections.push({
      properties: finalSectPr ?? getDefaultSectionProperties(),
      content: currentSectionContent
    });
  }
  return sections;
}
var rebuildBodySections = (documentBody) => {
  const { sections } = documentBody;
  if (!sections)
    return;
  const rebuilt = buildSections(documentBody.content, documentBody.finalSectionProperties);
  if (rebuilt.length > sections.length)
    panic("Removing blocks cannot add a section");
  for (const [index, section] of rebuilt.entries()) {
    const kept = sections[index];
    if (kept)
      kept.content = section.content;
  }
  sections.length = rebuilt.length;
};
function canonicalizeLeadingBodySectionProperties(bodyElement, body) {
  const firstBodyChild = bodyElement.elements?.find(({ type }) => type === "element");
  if (getLocalName(firstBodyChild?.name) !== "sectPr" || body.finalSectionProperties === undefined) {
    return;
  }
  const sectionBreakParagraphs = body.content.filter((block) => block.type === "paragraph" && block.sectionProperties !== undefined);
  if (sectionBreakParagraphs.length === 0) {
    return;
  }
  let nextProperties = body.finalSectionProperties;
  for (const paragraph of sectionBreakParagraphs) {
    const currentProperties = paragraph.sectionProperties;
    paragraph.sectionProperties = nextProperties;
    nextProperties = currentProperties;
  }
  body.finalSectionProperties = nextProperties;
}
function parseDocumentBackground(documentEl, context) {
  const element = findChildByNamespaceUri(documentEl, WORDPROCESSINGML_NAMESPACE_URIS, "background");
  if (!element) {
    return;
  }
  const background = {};
  const color = getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "color");
  if (color === "auto") {
    background.color = { auto: true };
  } else if (color !== null) {
    background.color = { rgb: color };
  }
  const themeColor = parseThemeColorAttribute({
    raw: getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "themeColor"),
    element: element.name ?? "w:background",
    context
  });
  if (themeColor !== undefined) {
    background.themeColor = themeColor;
  }
  const themeTint = getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "themeTint");
  if (themeTint !== null) {
    background.themeTint = themeTint;
  }
  const themeShade = getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "themeShade");
  if (themeShade !== null) {
    background.themeShade = themeShade;
  }
  const drawing = findChildByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "drawing");
  if (drawing) {
    background.drawing = { rawXml: captureVerbatimXml(drawing) };
  }
  return background;
}
var NO_CHILDREN = {};
var TEXT_RUN = {
  rPr: NO_CHILDREN,
  t: NO_CHILDREN,
  delText: NO_CHILDREN
};
var REVISION_RUNS = { r: TEXT_RUN };
var MARK_PROPERTIES = { ins: NO_CHILDREN, del: NO_CHILDREN };
var PLAIN_PARAGRAPH = {
  pPr: { rPr: MARK_PROPERTIES },
  r: TEXT_RUN,
  ins: REVISION_RUNS,
  del: REVISION_RUNS
};
var matchesPlainChildren = (parent, shape) => {
  for (const child of parent.elements ?? []) {
    if (child.type !== "element")
      continue;
    if (getNamespaceUri(child) !== NAMESPACES.w)
      return false;
    const name = getLocalName(child.name);
    const children = Object.hasOwn(shape, name) ? shape[name] : undefined;
    if (children === undefined || !matchesPlainChildren(child, children))
      return false;
  }
  return true;
};
var isPlainDocumentMetadataParagraph = (paragraph) => getNamespaceUri(paragraph) === NAMESPACES.w && matchesPlainChildren(paragraph, PLAIN_PARAGRAPH);
var parseFinalBodySectionProperties = (body, context) => {
  const finalSectPr = findChild(body, "w", "sectPr");
  return finalSectPr ? parseSectionProperties(finalSectPr, context) : undefined;
};
function parseDocumentBody(xml, styles = null, theme = null, numbering = null, rels = null, media = null, context, previews = standalonePreviewLedger()) {
  if (!xml)
    return { content: [] };
  return parseDocumentBodyTree({
    doc: parseXml(xml),
    styles,
    theme,
    numbering,
    rels,
    media,
    context,
    previews
  });
}
var parseDocumentBodyTree = ({
  doc,
  styles,
  theme,
  numbering,
  rels,
  media,
  context,
  previews
}) => {
  const result = { content: [] };
  const documentEl = (doc.elements ?? []).find((el) => el.type === "element" && getLocalName(el.name ?? "") === "document");
  if (!documentEl) {
    return result;
  }
  const background = parseDocumentBackground(documentEl, context);
  if (background !== undefined) {
    result.background = background;
  }
  const bodyEl = findChild(documentEl, "w", "body");
  if (!bodyEl) {
    return result;
  }
  markMisplacedAutomaticNoteMarks({ root: bodyEl, context });
  result.content = parseBlockContent(bodyEl, styles, theme, numbering, rels, media, {
    rootXmlns: collectXmlnsDeclarations(documentEl),
    context,
    previews
  });
  const finalSectionProperties = parseFinalBodySectionProperties(bodyEl, context);
  if (finalSectionProperties !== undefined)
    result.finalSectionProperties = finalSectionProperties;
  canonicalizeLeadingBodySectionProperties(bodyEl, result);
  result.sections = buildSections(result.content, result.finalSectionProperties);
  return result;
};
function getAllParagraphs(body) {
  const paragraphs = [];
  for (const block of body.content) {
    if (block.type === "paragraph") {
      paragraphs.push(block);
    } else if (block.type === "table") {
      paragraphs.push(...getTableParagraphs(block));
    } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      paragraphs.push(...getParagraphsFromBlocks(block.content));
    }
  }
  return paragraphs;
}
var getParagraphsFromBlocks = (blocks) => {
  const paragraphs = [];
  for (const block of blocks) {
    if (block.type === "paragraph") {
      paragraphs.push(block);
    } else if (block.type === "table") {
      paragraphs.push(...getTableParagraphs(block));
    } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      paragraphs.push(...getParagraphsFromBlocks(block.content));
    }
  }
  return paragraphs;
};
function getTableParagraphs(table) {
  const paragraphs = [];
  for (const row of table.rows) {
    for (const cell of row.cells) {
      for (const content of cell.content) {
        if (content.type === "paragraph") {
          paragraphs.push(content);
        } else if (content.type === "table") {
          paragraphs.push(...getTableParagraphs(content));
        } else if (content.type === "blockSdt" || content.type === "blockCustomXml") {
          paragraphs.push(...getParagraphsFromBlocks(content.content));
        }
      }
    }
  }
  return paragraphs;
}
function getAllTables(body) {
  const tables = [];
  for (const block of body.content) {
    if (block.type === "table") {
      tables.push(block);
      tables.push(...getNestedTables(block));
    } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      tables.push(...getTablesFromBlocks(block.content));
    }
  }
  return tables;
}
var getTablesFromBlocks = (blocks) => {
  const tables = [];
  for (const block of blocks) {
    if (block.type === "table") {
      tables.push(block, ...getNestedTables(block));
    } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      tables.push(...getTablesFromBlocks(block.content));
    }
  }
  return tables;
};
function getNestedTables(table) {
  const tables = [];
  for (const row of table.rows) {
    for (const cell of row.cells) {
      for (const content of cell.content) {
        if (content.type === "table") {
          tables.push(content);
          tables.push(...getNestedTables(content));
        } else if (content.type === "blockSdt" || content.type === "blockCustomXml") {
          tables.push(...getTablesFromBlocks(content.content));
        }
      }
    }
  }
  return tables;
}
function getParagraphCount(body) {
  return getAllParagraphs(body).length;
}
function getSectionCount(body) {
  return body.sections?.length ?? 1;
}
function hasTemplateVariables(body) {
  return extractAllTemplateVariables(body.content).length > 0;
}
export {
  buildSections,
  extractAllTemplateVariables,
  extractTemplateVariables,
  getAllParagraphs,
  getAllTables,
  getParagraphCount,
  getSectionCount,
  hasTemplateVariables,
  isPlainDocumentMetadataParagraph,
  parseDocumentBackground,
  parseDocumentBody,
  parseDocumentBodyTree,
  parseFinalBodySectionProperties,
  rebuildBodySections
};
