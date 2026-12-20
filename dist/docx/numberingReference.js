// src/docx/numberingReference.ts
import {
  isNumberingReference,
  mergeParagraphNumbering,
  NO_NUMBERING_NUM_ID,
  NO_PARAGRAPH_NUMBERING,
  paragraphNumberingFromSlots,
  paragraphNumberingLevel,
  paragraphNumberingReference,
  paragraphNumberingReferenceId,
  paragraphNumberingSlots,
  resolveParagraphNumbering,
  sameEffectiveParagraphNumbering,
  sameStatedParagraphNumbering
} from "@stll/docx-core/model";
import {
  paragraphNumberingFromSlots as paragraphNumberingFromSlots2
} from "@stll/docx-core/model";
import {
  findChild,
  parseNumberingLevelAttribute,
  parseNumericAttribute
} from "./xmlParser.js";
var readParagraphNumbering = (numPr) => {
  if (!numPr) {
    return;
  }
  const numIdElement = findChild(numPr, "w", "numId");
  const ilvlElement = findChild(numPr, "w", "ilvl");
  return paragraphNumberingFromSlots2({
    numId: numIdElement ? parseNumericAttribute(numIdElement, "w", "val") : undefined,
    ilvl: ilvlElement ? parseNumberingLevelAttribute(ilvlElement) : undefined
  });
};
export {
  NO_NUMBERING_NUM_ID,
  NO_PARAGRAPH_NUMBERING,
  isNumberingReference,
  mergeParagraphNumbering,
  paragraphNumberingFromSlots,
  paragraphNumberingLevel,
  paragraphNumberingReference,
  paragraphNumberingReferenceId,
  paragraphNumberingSlots,
  readParagraphNumbering,
  resolveParagraphNumbering,
  sameEffectiveParagraphNumbering,
  sameStatedParagraphNumbering
};
