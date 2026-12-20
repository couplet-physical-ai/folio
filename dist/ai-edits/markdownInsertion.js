// src/ai-edits/markdownInsertion.ts
import { Result } from "better-result";
import { compileMarkdownToContent } from "@stll/docx-core";
var isMarkdownParagraph = (block) => block.type === "paragraph" && block.content.every((item) => item.type === "run" && item.content.every((child) => child.type === "text" || child.type === "break" && child.breakType === undefined && child.sourceElement === undefined));
var unsupported = (message) => ({ type: "unsupported", message });
var compileMarkdownInsertion = (text) => {
  const compiled = Result.try({
    try: () => compileMarkdownToContent(text, { editProfile: "paragraphs" }),
    catch: () => "Markdown could not be parsed."
  });
  if (compiled.isErr())
    return unsupported(compiled.error);
  const { content, warnings, numbering } = compiled.value;
  const warning = warnings?.at(0);
  if (warning !== undefined)
    return unsupported(warning);
  if (content.length === 0)
    return unsupported("Markdown contains no blocks.");
  if (!content.every(isMarkdownParagraph))
    return unsupported("Markdown must contain supported paragraphs or a flat list.");
  if (numbering !== undefined) {
    const instance = numbering.nums.at(0);
    if (numbering.nums.length !== 1 || instance === undefined || content.some(({ listRendering }) => listRendering === undefined || listRendering.numId !== instance.numId || listRendering.level !== 0)) {
      return unsupported("Markdown list input must be one standalone flat list.");
    }
    const listKind = content.at(0)?.listRendering?.isBullet ? "bullet" : "numbered";
    return { type: "paragraphs", paragraphs: content, listKind };
  }
  const paragraphs = [];
  for (const paragraph of content) {
    const outlineLevel = paragraph.formatting?.outlineLevel;
    paragraphs.push({
      type: "paragraph",
      content: paragraph.content,
      ...outlineLevel !== undefined && { formatting: { outlineLevel } }
    });
  }
  return { type: "paragraphs", paragraphs };
};
var markdownRunText = (run) => run.content.map((item) => item.type === "text" ? item.text : `
`).join("");
var compileMarkdownTableRows = (text) => {
  const compiled = Result.try({
    try: () => compileMarkdownToContent(text, { editProfile: "table" }),
    catch: () => "Markdown could not be parsed."
  });
  if (compiled.isErr())
    return Result.err(compiled.error);
  const warning = compiled.value.warnings?.at(0);
  if (warning !== undefined)
    return Result.err(warning);
  const table = compiled.value.content.at(0);
  if (table?.type !== "table" || compiled.value.content.length !== 1)
    return Result.err("Expected one standalone Markdown table.");
  const rows = [];
  for (const row of table.rows) {
    const cells = [];
    for (const cell of row.cells) {
      const paragraph = cell.content.at(0);
      if (cell.content.length !== 1 || paragraph === undefined || !isMarkdownParagraph(paragraph))
        return Result.err("Markdown table cells must contain plain text.");
      cells.push(paragraph.content.map(markdownRunText).join(""));
    }
    rows.push(cells);
  }
  return Result.ok(rows);
};
export {
  compileMarkdownInsertion,
  compileMarkdownTableRows,
  markdownRunText
};
