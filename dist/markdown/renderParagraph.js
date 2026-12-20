// src/markdown/renderParagraph.ts
import { isQuoteStyle, resolveHeadingLevel } from "../docx/builtInStyles.js";
import { countParagraphList } from "./countParagraphList.js";
import {
  escapeLeadingBlockMarker,
  inlineBreaksToHtml,
  protectBreakBlanks
} from "./escape.js";
import { renderParagraphInline } from "./renderRuns.js";
var MAX_MARKDOWN_HEADING_LEVEL = 6;
function renderParagraph(ctx, pkg, para, placement) {
  return renderParagraphBlock(ctx, pkg, para, placement).markdown;
}
function renderParagraphBlock(ctx, pkg, para, placement) {
  const { visibleList, label } = countParagraphList(ctx, pkg, para);
  const written = renderParagraphInline(ctx, pkg, para.content, para.paraId);
  const blank = written.trim().length === 0;
  const inline = protectBreakBlanks(written);
  const styleId = para.formatting?.styleId;
  const headingLevel = placement === "flow" ? markdownHeadingLevel(ctx, para) : undefined;
  if (headingLevel !== undefined) {
    ctx.listIndentWidths = [];
    if (blank && !label) {
      return { type: "paragraph", markdown: "" };
    }
    const hashes = "#".repeat(Math.min(MAX_MARKDOWN_HEADING_LEVEL, headingLevel + 1));
    const headingInline = inlineBreaksToHtml(inline);
    return {
      markdown: [hashes, label, headingInline].filter((part) => part !== undefined && part !== "").join(" "),
      type: "paragraph"
    };
  }
  if (visibleList && label !== undefined) {
    return renderListItem(ctx, { list: visibleList, label, inline, blank });
  }
  ctx.listIndentWidths = [];
  if (placement === "flow" && isQuoteStyle(styleId, ctx.builtInStyles)) {
    return {
      markdown: inline.split(`
`).map((line) => `> ${line}`).join(`
`),
      type: "paragraph"
    };
  }
  return { type: "paragraph", markdown: escapeLeadingBlockMarker(inline) };
}
function markdownHeadingLevel(ctx, para) {
  return resolveHeadingLevel({
    outlineLevel: para.formatting?.outlineLevel,
    styleId: para.formatting?.styleId
  }, ctx.builtInStyles);
}
function listIndentWidth(ctx, level) {
  let width = 0;
  for (let ancestor = 0;ancestor < level; ancestor++) {
    width += ctx.listIndentWidths[ancestor] ?? 0;
  }
  return width;
}
function renderListItem(ctx, { list, label, inline, blank }) {
  const nativeMarker = list.isBullet || /^\d{1,9}[.)]$/u.test(label);
  if (!nativeMarker) {
    ctx.listIndentWidths = [];
    return {
      type: "paragraph",
      markdown: escapeLeadingBlockMarker(`${label} ${inline}`).trimEnd()
    };
  }
  ctx.listIndentWidths.length = list.level;
  const indent = " ".repeat(listIndentWidth(ctx, list.level));
  const marker = list.isBullet ? "- " : `${label} `;
  ctx.listIndentWidths[list.level] = marker.length;
  const markdown = `${indent}${marker}${escapeLeadingBlockMarker(inline)}`.trimEnd();
  return {
    type: "listItem",
    markdown,
    separation: blank ? "loose" : "tight"
  };
}
export {
  renderParagraph,
  renderParagraphBlock
};
