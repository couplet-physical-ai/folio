// src/canonical/commentAnchorParagraph.ts
import {
  locateParagraphThroughTextBoxes,
  paragraphsThroughTextBoxes
} from "@stll/docx-core/ops";
var findCommentAnchorParagraph = ({
  document,
  story,
  blockId
}) => {
  if (blockId !== undefined && blockId !== "") {
    const paragraph = locateParagraphThroughTextBoxes(document, story, blockId)?.paragraph;
    if (paragraph === undefined || paragraph.paraId === blockId)
      return paragraph;
  }
  return paragraphsThroughTextBoxes(document, story).find(({ paragraph }) => paragraph.paraId === blockId)?.paragraph;
};
export {
  findCommentAnchorParagraph
};
