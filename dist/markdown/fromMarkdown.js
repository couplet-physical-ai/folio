// src/markdown/fromMarkdown.ts
import { compileMarkdownToContent } from "@stll/docx-core";
import { createEmptyDocument } from "../utils/createDocument.js";
var applyMarkdownPageGeometry = (document) => {
  const section = document.package.document.finalSectionProperties;
  if (!section) {
    return;
  }
  section.marginTop = 480;
  section.marginBottom = 480;
  section.marginLeft = 480;
  section.marginRight = 480;
  section.headerDistance = 0;
  section.footerDistance = 0;
};
function fromMarkdown(markdown) {
  const document = createEmptyDocument();
  const { content, numbering, warnings } = compileMarkdownToContent(markdown);
  if (content.length > 0) {
    document.package.document.content = content;
  }
  if (numbering) {
    document.package.numbering = numbering;
  }
  if (warnings && warnings.length > 0) {
    document.warnings = [...document.warnings ?? [], ...warnings];
  }
  applyMarkdownPageGeometry(document);
  return document;
}
export {
  fromMarkdown
};
