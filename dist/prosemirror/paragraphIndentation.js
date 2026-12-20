// src/prosemirror/paragraphIndentation.ts
import { panic } from "better-result";
import { hangingFirstLineIndent } from "../utils/units.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
var DIRECT_PARAGRAPH_INDENTATION_KEYS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent"
];
var copyIndentationValue = ({
  target,
  key,
  value
}) => {
  switch (key) {
    case "hangingIndent":
      if (typeof value === "boolean") {
        target.hangingIndent = value;
      }
      return;
    case "indentLeft":
    case "indentRight":
    case "indentFirstLine":
      if (typeof value === "number") {
        target[key] = value;
      }
      return;
    default: {
      const unreachable = key;
      return panic("Unhandled paragraph indentation property", {
        key: unreachable
      });
    }
  }
};
var paragraphIndentationFromFormatting = (formatting) => {
  if (!formatting) {
    return;
  }
  const indentation = {};
  for (const key of DIRECT_PARAGRAPH_INDENTATION_KEYS) {
    copyIndentationValue({ target: indentation, key, value: formatting[key] });
  }
  if (indentation.indentFirstLine !== undefined && indentation.hangingIndent === undefined) {
    indentation.hangingIndent = false;
  }
  return Object.keys(indentation).length > 0 ? indentation : undefined;
};
var PARAGRAPH_INDENTATION_VALUE_KEYS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine"
];
var directParagraphIndentation = (attrs) => {
  const original = attrs._originalFormatting ?? undefined;
  const resolved = attrs._resolvedFormatting;
  const numbered = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  })) !== undefined;
  const indentation = {};
  for (const key of PARAGRAPH_INDENTATION_VALUE_KEYS) {
    const value = attrs[key];
    if (typeof value !== "number") {
      continue;
    }
    const stated = original?.[key] !== undefined;
    const zeroIsDefault = key === "indentRight" || !numbered;
    const inherited = resolved?.[key] === value || original === undefined && value === 0 && zeroIsDefault;
    if (stated || !inherited) {
      copyIndentationValue({ target: indentation, key, value });
    }
  }
  if (indentation.indentFirstLine !== undefined) {
    const hanging = attrs.hangingIndent === true;
    indentation.hangingIndent = hanging;
    if (hanging) {
      indentation.indentFirstLine = hangingFirstLineIndent(indentation.indentFirstLine);
    }
  } else if (original?.hangingIndent !== undefined && original.indentFirstLine === undefined && typeof attrs.hangingIndent === "boolean") {
    indentation.hangingIndent = attrs.hangingIndent;
  }
  return Object.keys(indentation).length > 0 ? indentation : undefined;
};
var paragraphIndentationEqual = (left, right) => DIRECT_PARAGRAPH_INDENTATION_KEYS.every((key) => left?.[key] === right?.[key]);
function withDirectParagraphIndentation(formatting, indentation) {
  const result = { ...formatting };
  for (const key of DIRECT_PARAGRAPH_INDENTATION_KEYS) {
    Reflect.deleteProperty(result, key);
  }
  if (indentation) {
    Object.assign(result, indentation);
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
var paragraphIndentationAttrPatch = ({
  direct,
  inherited
}) => {
  const effective = { ...inherited, ...direct };
  const hangingIndent = direct?.indentFirstLine === undefined ? effective.hangingIndent ?? false : direct.hangingIndent === true;
  return {
    indentLeft: effective.indentLeft ?? null,
    indentRight: effective.indentRight ?? null,
    indentFirstLine: effective.indentFirstLine ?? null,
    hangingIndent
  };
};
export {
  directParagraphIndentation,
  paragraphIndentationAttrPatch,
  paragraphIndentationEqual,
  paragraphIndentationFromFormatting,
  withDirectParagraphIndentation
};
