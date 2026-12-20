// src/fields/evaluateField.ts
import {
  computePageNumber,
  formatDate,
  parseFieldInstruction
} from "../docx/fieldParser.js";
import { localeDate, localeTime } from "./fieldClock.js";
import { evaluateFieldFormula } from "./formulaField.js";
import { resolveRunningStyleReference } from "./runningStyleReferences.js";
function dateFormatSwitch(parsed) {
  return parsed.switches.find((s) => s.switch === "@")?.value;
}
function hasRefNumberingSwitch(parsed) {
  return hasAnySwitch(parsed, ["n", "r", "w"]);
}
function hasPageRefPositionSwitch(parsed) {
  return hasAnySwitch(parsed, ["p"]);
}
function hasSeqHiddenSwitch(parsed) {
  return hasAnySwitch(parsed, ["h"]);
}
function hasAnySwitch(parsed, names) {
  return names.some((name) => hasSwitch(parsed, name));
}
function hasSwitch(parsed, name) {
  const normalized = name.toLowerCase();
  if (parsed.switches.some((s) => s.switch.toLowerCase() === normalized)) {
    return true;
  }
  const pattern = new RegExp(`\\\\${normalized}\\b`, "iu");
  return pattern.test(parsed.raw);
}
function evaluateField(parsed, ctx, options = {}) {
  const fallback = options.fallback ?? "";
  if (options.locked) {
    return fallback;
  }
  if (options.formula !== undefined) {
    return evaluateFieldFormula(options.formula, ctx) ?? fallback;
  }
  switch (parsed.type) {
    case "PAGE":
      return computePageNumber(ctx.pageNumber, parsed, ctx.pageNumberFormat);
    case "NUMPAGES":
      return computePageNumber(ctx.totalPages, parsed);
    case "SECTIONPAGES":
      return ctx.sectionPages === undefined ? fallback : computePageNumber(ctx.sectionPages, parsed);
    case "TIME": {
      const format = dateFormatSwitch(parsed);
      return format ? formatDate(ctx.clock, format) : localeTime(ctx.clock);
    }
    case "DATE": {
      const format = dateFormatSwitch(parsed);
      return format ? formatDate(ctx.clock, format) : localeDate(ctx.clock);
    }
    case "CREATEDATE":
    case "SAVEDATE":
    case "PRINTDATE":
      return fallback;
    case "PAGEREF": {
      if (hasPageRefPositionSwitch(parsed)) {
        return fallback;
      }
      const page = parsed.argument ? ctx.bookmarkPages.get(parsed.argument) : undefined;
      return page === undefined ? fallback : computePageNumber(page, parsed);
    }
    case "REF": {
      if (hasRefNumberingSwitch(parsed)) {
        return fallback;
      }
      const text = parsed.argument ? ctx.bookmarkText.get(parsed.argument) : undefined;
      return text ?? fallback;
    }
    case "STYLEREF":
      return ctx.runningStyle === undefined ? fallback : resolveRunningStyleReference(parsed, ctx.runningStyle) ?? fallback;
    case "SEQ": {
      if (hasSeqHiddenSwitch(parsed)) {
        return fallback;
      }
      const value = options.instanceId === undefined ? undefined : ctx.seqValues.get(options.instanceId);
      return value === undefined ? fallback : computePageNumber(value, parsed);
    }
    default:
      return fallback;
  }
}
function evaluateFieldInstruction(instruction, ctx, options = {}) {
  return evaluateField(parseFieldInstruction(instruction), ctx, options);
}
export {
  evaluateField,
  evaluateFieldInstruction
};
