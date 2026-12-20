// src/docx/numberingReferenceNormalization.ts
import {
  numberingInstanceResolves,
  PARSE_WARNING_CODES
} from "@stll/docx-core/model";
import {
  NO_PARAGRAPH_NUMBERING,
  paragraphNumberingReferenceId
} from "./numberingReference.js";
import { visitDocxParagraphs } from "./paragraphTraversal.js";
var resolvesNumbering = (numId, numbering) => numbering !== undefined && numberingInstanceResolves(numbering.definitions, numId);
var UNNUMBERED_PARAGRAPH_WARNING = PARSE_WARNING_CODES.unnumberedParagraph;
var UNNUMBERED_STYLE_WARNING = PARSE_WARNING_CODES.unnumberedStyle;
var normalizeNumberingReferences = ({
  documentBody,
  numbering,
  headers,
  footers,
  footnotes,
  endnotes
}) => {
  let unnumberedDanglingReferences = 0;
  const danglingNumIds = new Set;
  visitDocxParagraphs({ documentBody, headers, footers, footnotes, endnotes }, (paragraph) => {
    const formatting = paragraph.formatting;
    const numId = paragraphNumberingReferenceId(formatting?.numPr);
    if (!formatting || numId === undefined || resolvesNumbering(numId, numbering)) {
      return;
    }
    danglingNumIds.add(numId);
    formatting.numPr = NO_PARAGRAPH_NUMBERING;
    delete formatting.numPrFromStyle;
    delete paragraph.listRendering;
    unnumberedDanglingReferences += 1;
  });
  return { unnumberedDanglingReferences, danglingNumIds };
};
var normalizeStyleNumberingReferences = ({
  styles,
  numbering
}) => {
  const unnumberedStyleIds = [];
  const danglingNumIds = new Set;
  for (const style of styles) {
    const pPr = style.pPr;
    const numId = paragraphNumberingReferenceId(pPr?.numPr);
    if (!pPr || numId === undefined || resolvesNumbering(numId, numbering)) {
      continue;
    }
    danglingNumIds.add(numId);
    pPr.numPr = NO_PARAGRAPH_NUMBERING;
    unnumberedStyleIds.push(style.styleId);
  }
  return { unnumberedStyleIds, danglingNumIds };
};
export {
  UNNUMBERED_PARAGRAPH_WARNING,
  UNNUMBERED_STYLE_WARNING,
  normalizeNumberingReferences,
  normalizeStyleNumberingReferences
};
