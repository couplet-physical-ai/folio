// src/docx/strictNames.ts
import {
  STRICT_NAMES_BY_TRANSITIONAL_NAME
} from "./strictNames.gen.js";
import {
  findChild,
  getAttribute,
  parseNumericAttribute
} from "./xmlParser.js";
var spellingsOf = (slot) => {
  const local = slot.slice(slot.indexOf(" ") + 1);
  const transitional = local.startsWith("@") ? local.slice(1) : local;
  return [transitional, ...STRICT_NAMES_BY_TRANSITIONAL_NAME[slot]];
};
var findChildAnySpelling = (parent, slot) => {
  for (const spelling of spellingsOf(slot)) {
    const child = findChild(parent, "w", spelling);
    if (child !== null) {
      return child;
    }
  }
  return null;
};
var numericAttributeAnySpelling = (element, slot) => {
  for (const spelling of spellingsOf(slot)) {
    const value = parseNumericAttribute(element, "w", spelling);
    if (value !== undefined) {
      return value;
    }
  }
  return;
};
var hasAttributeAnySpelling = (element, slot) => spellingsOf(slot).some((spelling) => getAttribute(element, "w", spelling) !== null);
export {
  findChildAnySpelling,
  hasAttributeAnySpelling,
  numericAttributeAnySpelling
};
