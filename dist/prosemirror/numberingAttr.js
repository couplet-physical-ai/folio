// src/prosemirror/numberingAttr.ts
import { panic } from "better-result";
import {
  mergeParagraphNumbering,
  NO_PARAGRAPH_NUMBERING,
  paragraphNumberingFromSlots,
  paragraphNumberingReference,
  resolveParagraphNumbering
} from "@stll/docx-core/model";
var paragraphNumberingSourcesFromBoundary = ({
  numPr,
  numPrFromStyle
}) => ({
  numPr: numPr ?? undefined,
  numPrFromStyle: numPrFromStyle ?? undefined
});
var effectiveParagraphNumbering = ({
  numPr,
  numPrFromStyle
}) => resolveParagraphNumbering(mergeParagraphNumbering(numPrFromStyle, numPr));
var effectiveParagraphNumberingReference = (sources) => {
  const numbering = effectiveParagraphNumbering(sources);
  return numbering.kind === "reference" ? numbering : undefined;
};
var branded = (numbering) => numbering;
var paragraphNumberingAttr = (numbering) => {
  switch (numbering.kind) {
    case "none":
      return branded(NO_PARAGRAPH_NUMBERING);
    case "reference":
      return branded(paragraphNumberingReference({
        numId: numbering.numId,
        ilvl: numbering.ilvl
      }));
    case "levelOnly":
      return branded({ kind: "levelOnly", ilvl: numbering.ilvl });
    default: {
      const unhandled = numbering;
      return panic(`Unhandled paragraph numbering ${JSON.stringify(unhandled)}`);
    }
  }
};
var removedNumberingAttr = (numPrFromStyle) => numPrFromStyle?.kind === "reference" ? paragraphNumberingAttr(NO_PARAGRAPH_NUMBERING) : null;
var isNumberingSlot = (value) => typeof value === "number" && Number.isInteger(value) && value >= 0;
var paragraphNumberingFromAttrValue = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const kind = Reflect.get(value, "kind");
  if (kind === "none") {
    return branded(NO_PARAGRAPH_NUMBERING);
  }
  const ilvl = Reflect.get(value, "ilvl");
  if (kind === "levelOnly") {
    return isNumberingSlot(ilvl) ? branded({ kind: "levelOnly", ilvl }) : null;
  }
  if (kind !== "reference") {
    return null;
  }
  const numId = Reflect.get(value, "numId");
  if (!isNumberingSlot(numId) || ilvl !== undefined && !isNumberingSlot(ilvl)) {
    return null;
  }
  const stated = paragraphNumberingFromSlots({ ilvl, numId });
  return stated?.kind === "reference" ? branded(stated) : null;
};
var readParagraphNumberingAttr = (value) => {
  if (value === undefined || value === null) {
    return null;
  }
  const numbering = paragraphNumberingFromAttrValue(value);
  if (numbering === null) {
    panic(`Invalid paragraph numPr attr: ${JSON.stringify(value)}`);
  }
  return numbering;
};
export {
  effectiveParagraphNumbering,
  effectiveParagraphNumberingReference,
  paragraphNumberingAttr,
  paragraphNumberingFromAttrValue,
  paragraphNumberingSourcesFromBoundary,
  readParagraphNumberingAttr,
  removedNumberingAttr
};
