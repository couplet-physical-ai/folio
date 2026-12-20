// src/layout-painter/registry/modules/paragraph.ts
import { renderParagraphFragment } from "../../renderParagraph.js";
var paragraphModule = {
  kind: "paragraph",
  render({ fragment, block, measure, context, doc }) {
    return renderParagraphFragment(fragment, block, measure, context, {
      document: doc
    });
  }
};
export {
  paragraphModule
};
