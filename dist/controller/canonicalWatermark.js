// src/controller/canonicalWatermark.ts
import { storyPartsOpOf } from "@stll/docx-core/ops";
import { withCanonicalParagraphIds } from "../canonical/canonicalOperations.js";
import { setDocumentWatermark } from "../watermark/index.js";
var watermarkOperations = (doc, watermark) => {
  const marked = setDocumentWatermark(doc, watermark);
  const headers = new Map(marked.package.headers);
  const after = {
    ...marked,
    package: { ...marked.package, headers }
  };
  for (const [rId, header] of headers) {
    if (header.content.length > 0)
      continue;
    headers.set(rId, {
      ...header,
      content: withCanonicalParagraphIds([{ type: "paragraph", content: [] }], after)
    });
  }
  return [storyPartsOpOf({ before: doc, after })];
};
export {
  watermarkOperations
};
