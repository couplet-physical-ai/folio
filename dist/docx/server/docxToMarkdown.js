// src/docx/server/docxToMarkdown.ts
import { toMarkdown } from "../../markdown/index.js";
import { parseDocx } from "../parser.js";
async function docxToMarkdown(input, opts) {
  const doc = await parseDocx(input, { preloadFonts: false });
  return toMarkdown(doc, opts);
}
export {
  docxToMarkdown
};
