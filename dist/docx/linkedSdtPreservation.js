// src/docx/linkedSdtPreservation.ts
import { TaggedError } from "better-result";
import { preserveInlineChild } from "./preservedRunContent.js";
import {
  getChildElements,
  getLocalName,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var UnrepresentableLinkedSdtRevisionErrorBase = TaggedError("UnrepresentableLinkedSdtRevisionError");

class UnrepresentableLinkedSdtRevisionError extends UnrepresentableLinkedSdtRevisionErrorBase {
}
var preserveLinkedSdt = (root) => {
  const pending = getChildElements(root);
  while (pending.length > 0) {
    const node = pending.pop();
    if (!node)
      continue;
    const wordprocessing = WORDPROCESSINGML_NAMESPACE_URIS.has(node.namespaceUri ?? "");
    const name = getLocalName(node.name);
    if (wordprocessing && [
      "ins",
      "del",
      "moveFrom",
      "moveTo",
      "rPrChange",
      "pPrChange",
      "sectPrChange",
      "tblPrChange",
      "tblGridChange",
      "trPrChange",
      "tblPrExChange",
      "tcPrChange",
      "cellIns",
      "cellDel",
      "cellMerge",
      "numberingChange"
    ].includes(name)) {
      throw new UnrepresentableLinkedSdtRevisionError({
        message: "A content control under a hyperlink cannot preserve nested revisions as opaque XML."
      });
    }
    pending.push(...getChildElements(node));
  }
  return preserveInlineChild(root);
};
export {
  UnrepresentableLinkedSdtRevisionError,
  preserveLinkedSdt
};
