// src/docx/renderedPageBreakNormalization.ts
import { visitDocxParagraphs } from "./paragraphTraversal.js";
var normalizeRenderedPageBreakHints = ({
  documentBody,
  headers,
  footers,
  footnotes,
  endnotes
}) => {
  visitDocxParagraphs({ documentBody, headers, footers, footnotes, endnotes }, (paragraph) => {
    if (paragraph.renderedPageBreakBefore === true && !retainsLeadingRenderedPageBreak(paragraph.content)) {
      delete paragraph.renderedPageBreakBefore;
    }
  });
};
var retainsLeadingRenderedPageBreak = (content) => {
  const scan = { sawRenderedPageBreak: false };
  for (const item of content) {
    const result = scanParagraphContent(item, scan);
    if (result !== undefined) {
      return result;
    }
  }
  return false;
};
var scanRun = (run, scan) => {
  for (const content of run.content) {
    if (content.type === "renderedPageBreak") {
      scan.sawRenderedPageBreak = true;
      continue;
    }
    return scan.sawRenderedPageBreak;
  }
  return;
};
var scanHyperlink = (hyperlink, scan) => {
  for (const child of hyperlink.children) {
    if (child.type !== "run" && child.type !== "inlineWrapper" && child.type !== "complexField") {
      continue;
    }
    const result = child.type === "run" ? scanRun(child, scan) : scanParagraphContent(child, scan);
    if (result !== undefined) {
      return result;
    }
  }
  return;
};
var scanInlineContent = (content, scan) => {
  for (const child of content) {
    const result = scanParagraphContent(child, scan);
    if (result !== undefined) {
      return result;
    }
  }
  return;
};
var scanParagraphContent = (content, scan) => {
  if (content.type === "run") {
    return scanRun(content, scan);
  }
  if (content.type === "hyperlink") {
    return scanHyperlink(content, scan);
  }
  if (content.type === "simpleField") {
    return scanInlineContent(content.content, scan);
  }
  if (content.type === "insertion" || content.type === "deletion" || content.type === "moveFrom" || content.type === "moveTo") {
    return scanInlineContent(content.content, scan);
  }
  if (content.type === "inlineSdt" || content.type === "inlineWrapper") {
    for (const child of content.content) {
      const result = scanParagraphContent(child, scan);
      if (result !== undefined) {
        return result;
      }
    }
    return;
  }
  if (content.type === "complexField") {
    return scan.sawRenderedPageBreak;
  }
  return;
};
export {
  normalizeRenderedPageBreakHints
};
