// src/docx/server/createBilingualDocx.ts
import { FolioDocxReviewer } from "../../ai-edits/headless.js";
import { isFolioAIContentBlock } from "../../ai-edits/snapshot.js";
import { toArrayBuffer } from "../../utils/docxInput.js";
import { ensureParaIds } from "../ensureParaIds.js";
import { parseDocx } from "../parser.js";
import { createDocx } from "../rezip.js";
import {
  createBilingualDocument,
  readBilingualDocument
} from "./createBilingualDocument.js";
async function createBilingualDocx(input, options) {
  const stamped = await ensureParaIds(input);
  const stampedBuffer = await toArrayBuffer(stamped.docx);
  const editableParagraphIds = new Set((await FolioDocxReviewer.fromBuffer(stampedBuffer)).snapshot().blocks.filter(isFolioAIContentBlock).map(({ id }) => id));
  const source = await parseDocx(stampedBuffer, { preloadFonts: false });
  const { document, warnings } = createBilingualDocument(source, {
    ...options,
    editableParagraphIds
  });
  const buffer = await createDocx(document);
  const rows = await readBilingualDocx(buffer);
  return { buffer, rows, warnings };
}
async function readBilingualDocx(input) {
  const buffer = await toArrayBuffer(input);
  const document = await parseDocx(buffer, { preloadFonts: false });
  const editableParagraphIds = new Set((await FolioDocxReviewer.fromBuffer(buffer)).snapshot().blocks.filter(isFolioAIContentBlock).map(({ id }) => id));
  return readBilingualDocument(document, editableParagraphIds);
}
export {
  createBilingualDocx,
  readBilingualDocx
};
