// src/docx/server/templatePlan/planShape.ts
import {
  HIGHLIGHT_COLOR_VALUES,
  NUMBER_FORMAT_VALUES
} from "../../../types/documentEnumValues.js";
var OMIT_REASONS = new Set([
  "empty",
  "sourceToc",
  "pageArtifact",
  "duplicateLabel"
]);
var MERGES = new Set(["lineBreak", "space", "none"]);
var SUFFIXES = new Set(["tab", "space", "nothing"]);
var NUMBER_FORMATS = new Set(NUMBER_FORMAT_VALUES);
var CLEARED_HIGHLIGHT = "none";
var PLAN_HIGHLIGHT_COLORS = new Set(HIGHLIGHT_COLOR_VALUES.filter((color) => color !== CLEARED_HIGHLIGHT));
var FIELD_KIND = /^[A-Z][A-Z0-9]*$/u;
var MAX_LIST_LEVEL = 8;
var MAX_OUTLINE_LEVEL = 8;
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isString = (value) => typeof value === "string";
var isOptionalBoolean = (value) => value === undefined || typeof value === "boolean";
var isOptionalString = (value) => value === undefined || isString(value);
var isCount = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
var isListId = (value) => isCount(value) && value >= 1;
var isLevel = (value) => isCount(value) && value <= MAX_LIST_LEVEL;
var isPlainText = (text) => {
  for (let index = 0;index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    if (unit < 32 || unit === 127 || unit === 65534 || unit === 65535) {
      return false;
    }
    const high = unit >= 55296 && unit <= 56319;
    const low = unit >= 56320 && unit <= 57343;
    if (high) {
      const next = text.charCodeAt(index + 1);
      if (!(next >= 56320 && next <= 57343)) {
        return false;
      }
      index += 1;
    } else if (low) {
      return false;
    }
  }
  return true;
};
var isFontName = (value) => isString(value) && value.trim() !== "" && value.length <= 64 && isPlainText(value);
var numberingIssue = (value, where) => {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isObject(value)) {
    return `${where} names a malformed list.`;
  }
  const { numId, ilvl, restartFrom, baseNumId, group, sourceNumId } = value;
  if (sourceNumId !== undefined) {
    if (!isListId(sourceNumId)) {
      return `${where} keeps a source list with a malformed id.`;
    }
    if (numId !== "new" || restartFrom !== undefined || baseNumId !== undefined || group !== undefined) {
      return `${where} keeps a source list beside a list of the template.`;
    }
  }
  if (numId !== "new" && !isListId(numId)) {
    return `${where} names a list that is neither an id nor "new".`;
  }
  if (!isLevel(ilvl)) {
    return `${where} names a list level outside 0 to ${MAX_LIST_LEVEL}.`;
  }
  if (restartFrom !== undefined && !isCount(restartFrom)) {
    return `${where} restarts a list from a value that is not a count.`;
  }
  if (baseNumId !== undefined && !isListId(baseNumId)) {
    return `${where} bases a list on a malformed id.`;
  }
  if (group !== undefined && !(isString(group) && group !== "")) {
    return `${where} names a malformed list group.`;
  }
  return null;
};
var SECTION_STARTS = new Set(["nextPage", "evenPage", "oddPage"]);
var ORIENTATIONS = new Set(["portrait", "landscape"]);
var isTwips = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
var sectionIssue = (section, where) => {
  if (section === undefined) {
    return null;
  }
  if (!isObject(section)) {
    return `${where} describes a malformed section.`;
  }
  const { page, start } = section;
  if (start !== undefined && !(isString(start) && SECTION_STARTS.has(start))) {
    return `${where} names an unknown section start.`;
  }
  if (page === undefined) {
    return null;
  }
  if (!isObject(page) || !(isString(page["orientation"]) && ORIENTATIONS.has(page["orientation"])) || !isTwips(page["width"]) || !isTwips(page["height"]) || page["width"] === 0 || page["height"] === 0) {
    return `${where} describes a malformed page.`;
  }
  const margins = page["margins"];
  return margins === undefined || isObject(margins) && ["top", "right", "bottom", "left"].every((side) => isTwips(margins[side])) ? null : `${where} describes malformed page margins.`;
};
var INDENT_KEYS = new Set([
  "left",
  "hanging",
  "firstLine"
]);
var MAX_INDENT = 31680;
var isIndent = (value) => {
  if (!isObject(value)) {
    return false;
  }
  const keys = Object.keys(value);
  const side = (key, amount) => key === "left" ? typeof amount === "number" && Number.isSafeInteger(amount) && Math.abs(amount) <= MAX_INDENT : isCount(amount) && amount <= MAX_INDENT;
  return keys.length > 0 && keys.every((key) => INDENT_KEYS.has(key) && side(key, value[key])) && !(value["hanging"] !== undefined && value["firstLine"] !== undefined);
};
var MAX_TAB_STOPS = 16;
var TAB_ALIGNMENTS = new Set([
  "left",
  "center",
  "right",
  "decimal",
  "bar"
]);
var TAB_LEADERS = new Set([
  "dot",
  "hyphen",
  "underscore",
  "heavy",
  "middleDot"
]);
var tabPositionOf = (stop) => {
  if (isCount(stop)) {
    return stop;
  }
  if (!isObject(stop)) {
    return null;
  }
  const keys = Object.keys(stop);
  const known = keys.every((key) => key === "position" || key === "alignment" || key === "leader");
  return known && isCount(stop["position"]) && (stop["alignment"] === undefined || TAB_ALIGNMENTS.has(stop["alignment"])) && (stop["leader"] === undefined || TAB_LEADERS.has(stop["leader"])) ? stop["position"] : null;
};
var isTabStops = (value) => {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_TAB_STOPS) {
    return false;
  }
  let previous = 0;
  for (const stop of value) {
    const position = tabPositionOf(stop);
    if (position === null || position <= previous || position > MAX_INDENT) {
      return false;
    }
    previous = position;
  }
  return true;
};
var ALIGNMENTS = new Set([
  "left",
  "center",
  "right",
  "both"
]);
var isAlignment = (value) => isString(value) && ALIGNMENTS.has(value);
var SPACING_SIDES = new Set(["before", "after", "line"]);
var LINE_RULES = new Set(["auto", "exact", "atLeast"]);
var isSpacing = (value) => {
  if (!isObject(value)) {
    return false;
  }
  const keys = Object.keys(value);
  const rule = value["lineRule"];
  return keys.some((key) => SPACING_SIDES.has(key)) && keys.every((key) => key === "lineRule" || SPACING_SIDES.has(key) && isCount(value[key]) && value[key] <= MAX_INDENT) && (value["line"] === undefined || value["line"] > 0) && (rule === undefined || value["line"] !== undefined && isString(rule) && LINE_RULES.has(rule));
};
var sourceItemIssue = (item, where) => {
  if (!isString(item["blockId"]) || !isString(item["hash"])) {
    return `${where} names no source block and hash.`;
  }
  for (const key of ["styleId", "cellStyleId", "stripLabel"]) {
    if (!isOptionalString(item[key])) {
      return `${where} carries a malformed ${key}.`;
    }
  }
  for (const key of [
    "labelAsText",
    "pageBreakBefore",
    "keepNext",
    "stripLabelBreak",
    "dropPageShapes"
  ]) {
    if (!isOptionalBoolean(item[key])) {
      return `${where} carries a malformed ${key}.`;
    }
  }
  if (item["indent"] !== undefined && !isIndent(item["indent"])) {
    return `${where} carries a malformed indent.`;
  }
  if (item["width"] !== undefined && !(isCount(item["width"]) && item["width"] > 0 && item["width"] <= MAX_INDENT)) {
    return `${where} carries a malformed width.`;
  }
  if (item["tabStops"] !== undefined && !isTabStops(item["tabStops"])) {
    return `${where} carries malformed tab stops.`;
  }
  if (item["tabStopsOnly"] !== undefined && (item["tabStopsOnly"] !== true || item["tabStops"] === undefined)) {
    return `${where} clears its style's tab stops without stops of its own.`;
  }
  if (item["alignment"] !== undefined && !isAlignment(item["alignment"])) {
    return `${where} carries an unknown alignment.`;
  }
  if (item["emphasis"] !== undefined && item["emphasis"] !== "source") {
    return `${where} carries an unknown emphasis.`;
  }
  const outlineLevel = item["outlineLevel"];
  if (outlineLevel !== undefined && !(typeof outlineLevel === "number" && Number.isInteger(outlineLevel) && outlineLevel >= 0 && outlineLevel <= MAX_OUTLINE_LEVEL)) {
    return `${where} carries an outline level outside 0 to ${MAX_OUTLINE_LEVEL}.`;
  }
  if (item["spacing"] !== undefined && !isSpacing(item["spacing"])) {
    return `${where} carries a malformed spacing.`;
  }
  const merge = item["mergeNext"];
  if (merge !== undefined && !(isString(merge) && MERGES.has(merge))) {
    return `${where} names an unknown merge.`;
  }
  const section = sectionIssue(item["endsSection"], where);
  if (section !== null) {
    return section;
  }
  const numbering = numberingIssue(item["numbering"], where);
  if (numbering !== null) {
    return numbering;
  }
  const nested = item["nested"];
  if (nested === undefined) {
    return null;
  }
  if (!Array.isArray(nested)) {
    return `${where} carries malformed nested placements.`;
  }
  const seen = new Set;
  for (const entry of nested) {
    if (!isObject(entry) || !isString(entry["blockId"])) {
      return `${where} carries a nested placement without a block.`;
    }
    if (seen.has(entry["blockId"])) {
      return `${where} places nested block ${entry["blockId"]} twice.`;
    }
    seen.add(entry["blockId"]);
    if (!isOptionalString(entry["styleId"]) || !isOptionalString(entry["stripLabel"]) || !isOptionalBoolean(entry["labelAsText"]) || !isOptionalBoolean(entry["keepNext"]) || !isOptionalBoolean(entry["dropPageShapes"]) || entry["indent"] !== undefined && !isIndent(entry["indent"]) || entry["tabStops"] !== undefined && !isTabStops(entry["tabStops"]) || entry["tabStopsOnly"] !== undefined && (entry["tabStopsOnly"] !== true || entry["tabStops"] === undefined) || entry["alignment"] !== undefined && !isAlignment(entry["alignment"]) || entry["spacing"] !== undefined && !isSpacing(entry["spacing"])) {
      return `${where} carries a malformed nested placement.`;
    }
    const nestedNumbering = numberingIssue(entry["numbering"], where);
    if (nestedNumbering !== null) {
      return nestedNumbering;
    }
  }
  return null;
};
var bodyIssue = (body) => {
  if (!Array.isArray(body)) {
    return "The plan has no body.";
  }
  for (const [index, item] of body.entries()) {
    const where = `Body item ${index}`;
    if (!isObject(item)) {
      return `${where} is malformed.`;
    }
    switch (item["kind"]) {
      case "template":
        if (!Array.isArray(item["templateBlockIds"]) || !item["templateBlockIds"].every(isString)) {
          return `${where} names no template blocks.`;
        }
        break;
      case "source": {
        const issue = sourceItemIssue(item, where);
        if (issue !== null) {
          return issue;
        }
        break;
      }
      case "slot":
        if (!isString(item["templateBlockId"]) || !Array.isArray(item["sourceBlockIds"]) || item["sourceBlockIds"].length === 0 || !item["sourceBlockIds"].every(isString)) {
          return `${where} is a slot without a template paragraph or source blocks.`;
        }
        break;
      default:
        return `${where} has an unknown kind.`;
    }
  }
  return null;
};
var omitIssue = (omit) => {
  if (!Array.isArray(omit)) {
    return "The plan has no omit list.";
  }
  for (const entry of omit) {
    if (!isObject(entry) || !isString(entry["blockId"]) || !isString(entry["reason"]) || !OMIT_REASONS.has(entry["reason"])) {
      return "The plan omits a block without an id or for an unknown reason.";
    }
  }
  return null;
};
var patchesIssue = (patches) => {
  if (patches === undefined) {
    return null;
  }
  if (!Array.isArray(patches)) {
    return "The plan's numbering patches are malformed.";
  }
  const seen = new Set;
  for (const patch of patches) {
    if (!isObject(patch) || !isCount(patch["abstractNumId"]) || !isLevel(patch["ilvl"])) {
      return "A numbering patch names no list definition and level.";
    }
    const key = `${String(patch["abstractNumId"])}:${String(patch["ilvl"])}`;
    if (seen.has(key)) {
      return `Two numbering patches change level ${String(patch["ilvl"])} of list definition ${String(patch["abstractNumId"])}.`;
    }
    seen.add(key);
    const { numFmt, lvlText, start, suff, indent, font, isLgl } = patch;
    if (font !== undefined && !isFontName(font) || numFmt !== undefined && !(isString(numFmt) && NUMBER_FORMATS.has(numFmt)) || lvlText !== undefined && !(isString(lvlText) && isPlainText(lvlText)) || start !== undefined && !isCount(start) || suff !== undefined && !(isString(suff) && SUFFIXES.has(suff)) || !isOptionalBoolean(isLgl) || indent !== undefined && !isIndent(indent)) {
      return "A numbering patch carries a malformed value.";
    }
  }
  return null;
};
var spansIssue = (plan) => {
  const { references, highlights } = plan;
  if (references !== undefined) {
    if (!Array.isArray(references)) {
      return "The plan's references are malformed.";
    }
    for (const reference of references) {
      if (!isObject(reference) || !isString(reference["blockId"]) || !isString(reference["targetBlockId"]) || !isCount(reference["start"]) || !isCount(reference["end"]) || !isString(reference["instruction"]) || !(reference["field"] === undefined || reference["field"] === "REF" || reference["field"] === "PAGEREF")) {
        return "A reference is malformed.";
      }
      const expected = reference["expectedText"];
      if (!isString(expected) || expected === "" || !isPlainText(expected)) {
        return `A reference in ${reference["blockId"]} has no plain cached text.`;
      }
    }
  }
  if (highlights !== undefined) {
    if (!Array.isArray(highlights)) {
      return "The plan's highlights are malformed.";
    }
    for (const highlight of highlights) {
      if (!isObject(highlight) || !isString(highlight["blockId"]) || !isCount(highlight["start"]) || !isCount(highlight["end"]) || !isString(highlight["color"]) || !isOptionalString(highlight["note"])) {
        return "A highlight is malformed.";
      }
    }
  }
  return null;
};
var fieldsIssue = (fields) => {
  if (fields === undefined) {
    return null;
  }
  if (!isObject(fields)) {
    return "The plan's field choices are malformed.";
  }
  const { freezeKinds, updateOnOpen } = fields;
  if (freezeKinds !== undefined && !(Array.isArray(freezeKinds) && freezeKinds.every((kind) => isString(kind) && FIELD_KIND.test(kind)))) {
    return "The plan freezes field kinds that are not field names.";
  }
  if (updateOnOpen !== undefined && typeof updateOnOpen !== "boolean") {
    return "The plan's update-on-open choice is not a boolean.";
  }
  if (!isOptionalBoolean(fields["contentsOutlineLevels"])) {
    return "The plan's choice for outline levels in the contents is not a boolean.";
  }
  return null;
};
var compatIssue = (compat) => {
  if (compat === undefined) {
    return null;
  }
  return isObject(compat) && isOptionalBoolean(compat["doNotExpandShiftReturn"]) ? null : "The plan's compatibility settings are malformed.";
};
var planShapeIssue = (plan) => {
  if (!isObject(plan) || plan["version"] !== 1 || !isString(plan["sourceSha256"]) || !isString(plan["templateSha256"])) {
    return "The plan is not a version 1 template plan.";
  }
  return bodyIssue(plan["body"]) ?? omitIssue(plan["omit"]) ?? patchesIssue(plan["numberingPatches"]) ?? spansIssue(plan) ?? fieldsIssue(plan["fields"]) ?? compatIssue(plan["compat"]) ?? (plan["trackedChanges"] === undefined || plan["trackedChanges"] === "accept" || plan["trackedChanges"] === "reject" || plan["trackedChanges"] === "keep" ? null : "The plan names an unknown view of tracked changes.") ?? sectionIssue(plan["lastSection"], "The plan's last section") ?? (plan["bodySection"] === undefined || isCount(plan["bodySection"]) ? null : "The plan's body section is no position of a section.") ?? (plan["emptyTemplateBlockIds"] === undefined || Array.isArray(plan["emptyTemplateBlockIds"]) && plan["emptyTemplateBlockIds"].every(isString) ? null : "The plan's emptied template blocks are no list of block ids.") ?? (plan["textEffects"] === undefined || plan["textEffects"] === "normalize" || plan["textEffects"] === "keep" ? null : "The plan's choice for text effects is unknown.") ?? (plan["sourceHeaders"] === undefined || plan["sourceHeaders"] === "drop" || plan["sourceHeaders"] === "keep" ? null : "The plan's choice for the source's headers and footers is unknown.") ?? (plan["comments"] === undefined || plan["comments"] === "drop" || plan["comments"] === "keep" ? null : "The plan's choice for the source's comments is unknown.") ?? (plan["internalLinks"] === undefined || plan["internalLinks"] === "drop" || plan["internalLinks"] === "keep" ? null : "The plan's choice for the source's internal links is unknown.") ?? (plan["textColors"] === undefined || plan["textColors"] === "drop" || plan["textColors"] === "keep" ? null : "The plan's choice for the source's text colours is unknown.");
};
export {
  OMIT_REASONS,
  PLAN_HIGHLIGHT_COLORS,
  isPlainText,
  planShapeIssue
};
