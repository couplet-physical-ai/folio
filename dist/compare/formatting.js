// src/compare/formatting.ts
import { canonicalInlinePresentationSegments } from "../internal/compare/inline-presentation.js";
var inlineFormattingSegments = ({
  baseBlock,
  targetBlock,
  maxSegments
}) => canonicalInlinePresentationSegments({
  baseBlock,
  revisedBlock: targetBlock,
  maxSegments,
  presentationBasis: baseBlock.styleId === targetBlock.styleId ? "full" : "authored"
});
export {
  inlineFormattingSegments
};
