// src/prosemirror/runFormattingFromMarks.ts
import { writableCopy } from "../types/documentModel.js";
import { normalizeHorizontalScalePercent } from "../utils/horizontalScale.js";
import { mergeTextFormatting } from "../utils/textFormattingMerge.js";
import {
  expectCharacterSpacingMarkAttrs,
  expectCharacterStyleMarkAttrs,
  expectEmphasisMarkAttrs,
  expectFontFamilyMarkAttrs,
  expectFontSizeMarkAttrs,
  expectHighlightMarkAttrs,
  expectLanguageMarkAttrs,
  expectRunFormattingOverrideMarkAttrs,
  expectRunShadingMarkAttrs,
  expectStrikeMarkAttrs,
  expectTextColorMarkAttrs,
  expectTextEffectMarkAttrs,
  expectUnderlineMarkAttrs
} from "./attrs/index.js";
import {
  runShadingAttrsToShading,
  shadingToRunShadingAttrs
} from "./conversion/runShadingMark.js";
import {
  applyRunFormattingOverrideAttrs,
  buildRunFormattingOverrideAttrs
} from "./extensions/marks/RunFormattingOverrideExtension.js";
import {
  authoredRunFormattingFromAttrs,
  hasAuthoredRunFormattingProvenance
} from "./runFormattingProvenance.js";
import {
  paragraphFormattingForRun,
  resolveEffectiveRunStyleFormatting
} from "./runStyleFormatting.js";
var RUN_FORMATTING_VISUAL_GROUPS = {
  bold: "bold",
  boldCs: null,
  italic: "italic",
  italicCs: null,
  underline: "underline",
  strike: "strike",
  doubleStrike: "strike",
  vertAlign: "vertAlign",
  smallCaps: "smallCaps",
  allCaps: "allCaps",
  hidden: "hidden",
  noProof: null,
  color: "color",
  highlight: "highlight",
  shading: "shading",
  fontSize: "fontSize",
  fontSizeCs: null,
  fontFamily: "fontFamily",
  language: "language",
  spacing: "characterSpacing",
  position: "characterSpacing",
  scale: "characterSpacing",
  kerning: "characterSpacing",
  effect: "effect",
  emphasisMark: "emphasisMark",
  emboss: "emboss",
  imprint: "imprint",
  outline: "outline",
  shadow: "shadow",
  rtl: "rtl",
  cs: null,
  styleId: null,
  preserved: null
};
var RUN_FORMATTING_FAST_PATH_DISPOSITION = {
  bold: "visual",
  boldCs: "structural",
  italic: "visual",
  italicCs: "structural",
  underline: "visual",
  strike: "visual",
  doubleStrike: "visual",
  vertAlign: "visual",
  smallCaps: "visual",
  allCaps: "visual",
  hidden: "visual",
  noProof: "structural",
  color: "visual",
  highlight: "visual",
  shading: "visual",
  fontSize: "visual",
  fontSizeCs: "structural",
  fontFamily: "visual",
  language: "visual",
  spacing: "visual",
  position: "visual",
  scale: "visual",
  kerning: "visual",
  effect: "visual",
  emphasisMark: "visual",
  emboss: "visual",
  imprint: "visual",
  outline: "visual",
  shadow: "visual",
  rtl: "visual",
  cs: "structural",
  styleId: "character-style",
  preserved: "structural"
};
var hasOnlyCarrierlessVisualFormatting = (formatting) => {
  for (const property of Object.keys(formatting)) {
    if (RUN_FORMATTING_FAST_PATH_DISPOSITION[property] !== "visual") {
      return false;
    }
  }
  return true;
};
var visibleUnderline = (formatting) => {
  const underline = formatting?.underline;
  return underline?.style === "none" ? undefined : underline;
};
var visibleStrike = (formatting) => {
  if (formatting?.doubleStrike === true) {
    return "double";
  }
  return formatting?.strike === true ? "single" : undefined;
};
var visibleColor = (formatting) => formatting?.color?.auto === true ? undefined : formatting?.color;
var visibleValue = (value) => value === "none" ? undefined : value;
var sameVisualFormatting = (left, right) => {
  if (left?.bold === true !== (right?.bold === true) || left?.italic === true !== (right?.italic === true) || !sameFormattingValue(visibleUnderline(left), visibleUnderline(right)) || visibleStrike(left) !== visibleStrike(right) || !sameFormattingValue(visibleColor(left), visibleColor(right)) || visibleValue(left?.highlight) !== visibleValue(right?.highlight) || (left?.fontSize || undefined) !== (right?.fontSize || undefined) || !sameFormattingValue(left?.fontFamily, right?.fontFamily) || !sameFormattingValue(left?.language, right?.language) || (left?.vertAlign === "superscript" || left?.vertAlign === "subscript" ? left.vertAlign : undefined) !== (right?.vertAlign === "superscript" || right?.vertAlign === "subscript" ? right.vertAlign : undefined) || left?.allCaps === true !== (right?.allCaps === true) || left?.smallCaps === true !== (right?.smallCaps === true) || left?.hidden === true !== (right?.hidden === true) || left?.emboss === true !== (right?.emboss === true) || left?.imprint === true !== (right?.imprint === true) || left?.shadow === true !== (right?.shadow === true) || left?.outline === true !== (right?.outline === true) || left?.rtl === true !== (right?.rtl === true) || (typeof left?.spacing === "number" ? left.spacing : null) !== (typeof right?.spacing === "number" ? right.spacing : null) || (typeof left?.position === "number" ? left.position : null) !== (typeof right?.position === "number" ? right.position : null) || (normalizeHorizontalScalePercent(left?.scale) ?? null) !== (normalizeHorizontalScalePercent(right?.scale) ?? null) || (typeof left?.kerning === "number" ? left.kerning : null) !== (typeof right?.kerning === "number" ? right.kerning : null) || visibleValue(left?.effect) !== visibleValue(right?.effect) || visibleValue(left?.emphasisMark) !== visibleValue(right?.emphasisMark)) {
    return false;
  }
  return sameFormattingValue(shadingToRunShadingAttrs(left?.shading), shadingToRunShadingAttrs(right?.shading));
};
var visualFormattingGroups = (formatting) => {
  const groups = new Map;
  if (!formatting) {
    return groups;
  }
  if (formatting.bold) {
    groups.set("bold", true);
  }
  if (formatting.italic) {
    groups.set("italic", true);
  }
  if (formatting.underline && formatting.underline.style !== "none") {
    groups.set("underline", {
      style: formatting.underline.style || "single",
      ...formatting.underline.color ? { color: formatting.underline.color } : {}
    });
  }
  if (formatting.strike || formatting.doubleStrike) {
    groups.set("strike", formatting.doubleStrike ? "double" : "single");
  }
  if (formatting.color && !formatting.color.auto) {
    const { rgb, themeColor, themeTint, themeShade } = formatting.color;
    groups.set("color", {
      ...rgb ? { rgb } : {},
      ...themeColor ? { themeColor } : {},
      ...themeTint ? { themeTint } : {},
      ...themeShade ? { themeShade } : {}
    });
  }
  if (formatting.highlight && formatting.highlight !== "none") {
    groups.set("highlight", formatting.highlight);
  }
  const shadingAttrs = shadingToRunShadingAttrs(formatting.shading);
  if (shadingAttrs) {
    groups.set("shading", runShadingAttrsToShading(shadingAttrs));
  }
  if (formatting.fontSize) {
    groups.set("fontSize", formatting.fontSize);
  }
  if (formatting.fontFamily) {
    const {
      ascii,
      hAnsi,
      eastAsia,
      cs,
      hint,
      asciiTheme,
      hAnsiTheme,
      eastAsiaTheme,
      csTheme
    } = formatting.fontFamily;
    groups.set("fontFamily", {
      ...ascii ? { ascii } : {},
      ...hAnsi ? { hAnsi } : {},
      ...eastAsia ? { eastAsia } : {},
      ...cs ? { cs } : {},
      ...hint ? { hint } : {},
      ...asciiTheme ? { asciiTheme } : {},
      ...hAnsiTheme ? { hAnsiTheme } : {},
      ...eastAsiaTheme ? { eastAsiaTheme } : {},
      ...csTheme ? { csTheme } : {}
    });
  }
  if (formatting.language) {
    const { val, eastAsia, bidi } = formatting.language;
    groups.set("language", {
      ...val ? { val } : {},
      ...eastAsia ? { eastAsia } : {},
      ...bidi ? { bidi } : {}
    });
  }
  if (formatting.vertAlign === "superscript" || formatting.vertAlign === "subscript") {
    groups.set("vertAlign", formatting.vertAlign);
  }
  for (const [property, group] of [
    ["allCaps", "allCaps"],
    ["smallCaps", "smallCaps"],
    ["hidden", "hidden"],
    ["emboss", "emboss"],
    ["imprint", "imprint"],
    ["shadow", "shadow"],
    ["outline", "outline"],
    ["rtl", "rtl"]
  ]) {
    if (formatting[property]) {
      groups.set(group, true);
    }
  }
  const spacing = typeof formatting.spacing === "number" ? formatting.spacing : null;
  const position = typeof formatting.position === "number" ? formatting.position : null;
  const scale = normalizeHorizontalScalePercent(formatting.scale) ?? null;
  const kerning = typeof formatting.kerning === "number" ? formatting.kerning : null;
  if (spacing !== null || position !== null || scale !== null || kerning !== null) {
    groups.set("characterSpacing", { spacing, position, scale, kerning });
  }
  if (formatting.effect && formatting.effect !== "none") {
    groups.set("effect", formatting.effect);
  }
  if (formatting.emphasisMark && formatting.emphasisMark !== "none") {
    groups.set("emphasisMark", formatting.emphasisMark);
  }
  return groups;
};
var expectedRunFormattingOverrideAttrs = (authoredFormatting) => {
  const attrs = buildRunFormattingOverrideAttrs(authoredFormatting, {
    type: "authored-baseline",
    formatting: authoredFormatting
  });
  const hasDirectFormatting = Object.keys(authoredFormatting).some((property) => property !== "styleId");
  if (!attrs && !hasDirectFormatting) {
    return;
  }
  const expected = { ...attrs };
  const directFontProperties = ["color", "fontFamily", "fontSize"].filter((property) => authoredFormatting[property] !== undefined);
  if (directFontProperties.length > 0) {
    expected.directFontProperties = directFontProperties;
  }
  const complexScriptPropertyAbsences = [
    ["bold", "boldCs"],
    ["italic", "italicCs"],
    ["fontSize", "fontSizeCs"]
  ].filter(([ordinary, complex]) => authoredFormatting[ordinary] !== undefined && authoredFormatting[complex] === undefined).map(([, complex]) => complex);
  if (complexScriptPropertyAbsences.length > 0) {
    expected.complexScriptPropertyAbsences = complexScriptPropertyAbsences;
  }
  return Object.keys(expected).length > 0 ? expected : undefined;
};
var changedVisualFormattingGroups = (observedFormatting, expectedFormatting) => {
  const actual = visualFormattingGroups(observedFormatting);
  const expected = visualFormattingGroups(expectedFormatting);
  const changed = new Set;
  for (const group of new Set([...actual.keys(), ...expected.keys()])) {
    const actualValue = actual.get(group);
    const expectedValue = expected.get(group);
    if (!sameFormattingValue(actualValue, expectedValue)) {
      changed.add(group);
    }
  }
  return changed;
};
var runFormattingPatchFromMarks = (beforeMarks, afterMarks) => {
  const observedMarks = (marks) => marks.filter(({ type }) => type.name !== "runFormattingOverride");
  const before = marksToTextFormatting(observedMarks(beforeMarks));
  const after = marksToTextFormatting(observedMarks(afterMarks));
  const changed = changedVisualFormattingGroups(after, before);
  const patch = before.styleId === after.styleId ? {} : { styleId: after.styleId ?? null };
  const isFormattingKey = (key) => Object.hasOwn(RUN_FORMATTING_VISUAL_GROUPS, key);
  for (const [key, group] of Object.entries(RUN_FORMATTING_VISUAL_GROUPS)) {
    if (!isFormattingKey(key) || group === null || !changed.has(group))
      continue;
    Reflect.set(patch, key, after[key] ?? null);
  }
  return patch;
};
var VISUAL_BOOLEAN_FORMATTING_PROPERTIES = new Set([
  "allCaps",
  "bold",
  "doubleStrike",
  "emboss",
  "hidden",
  "imprint",
  "italic",
  "outline",
  "rtl",
  "shadow",
  "smallCaps",
  "strike"
]);
var fontFamilyDifference = (actual, inherited) => {
  const difference = {};
  for (const property of [
    "ascii",
    "hAnsi",
    "eastAsia",
    "cs",
    "hint",
    "asciiTheme",
    "hAnsiTheme",
    "eastAsiaTheme",
    "csTheme"
  ]) {
    const value = actual[property];
    if (value !== undefined && value !== inherited?.[property]) {
      Reflect.set(difference, property, value);
    }
  }
  return Object.keys(difference).length > 0 ? difference : undefined;
};
var DIRECT_OVERRIDE_FORMATTING_PROPERTIES = [
  "allCaps",
  "bold",
  "boldCs",
  "cs",
  "doubleStrike",
  "emboss",
  "fontSizeCs",
  "hidden",
  "noProof",
  "imprint",
  "italic",
  "italicCs",
  "outline",
  "rtl",
  "shadow",
  "smallCaps",
  "strike",
  "underline"
];
var POSITIVE_OVERRIDE_PROPERTIES_REPRESENTED_BY_VISUAL_MARKS = new Set([
  "allCaps",
  "emboss",
  "hidden",
  "imprint",
  "outline",
  "rtl",
  "shadow",
  "smallCaps",
  "strike"
]);
var setFormattingFromOverrideSignal = (formatting, property, value) => {
  Reflect.deleteProperty(formatting, property);
  if (value === undefined) {
    return;
  }
  if (property === "underline") {
    formatting.underline = { style: "none" };
    return;
  }
  Reflect.set(formatting, property, value);
};
var sameFormattingValue = (left, right) => {
  if (left === right) {
    return true;
  }
  if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) {
    return false;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    return left.every((value, index) => sameFormattingValue(value, right[index]));
  }
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  return leftKeys.every((key) => Object.prototype.hasOwnProperty.call(right, key) && sameFormattingValue(Reflect.get(left, key), Reflect.get(right, key)));
};
var reconcileOverrideSignals = (formatting, current, expected, inheritedFormatting, observedFormatting) => {
  for (const property of DIRECT_OVERRIDE_FORMATTING_PROPERTIES) {
    if (sameFormattingValue(current?.[property], expected?.[property])) {
      continue;
    }
    if (current?.[property] === undefined && expected?.[property] === true && POSITIVE_OVERRIDE_PROPERTIES_REPRESENTED_BY_VISUAL_MARKS.has(property)) {
      continue;
    }
    if (current && hasAuthoredRunFormattingProvenance(current) && expected?.[property] === undefined && sameFormattingValue(current[property], inheritedFormatting?.[property])) {
      continue;
    }
    setFormattingFromOverrideSignal(formatting, property, current?.[property]);
  }
  for (const property of ["color", "fontFamily", "fontSize"]) {
    const currentIsDirect = current?.directFontProperties?.includes(property) === true;
    const expectedIsDirect = expected?.directFontProperties?.includes(property) === true;
    if (currentIsDirect === expectedIsDirect) {
      continue;
    }
    if (!currentIsDirect) {
      Reflect.deleteProperty(formatting, property);
      continue;
    }
    const observed = observedFormatting[property];
    if (observed !== undefined) {
      Reflect.set(formatting, property, observed);
    }
  }
  for (const property of ["boldCs", "italicCs", "fontSizeCs"]) {
    const currentIsAbsent = current?.complexScriptPropertyAbsences?.includes(property) === true;
    const expectedIsAbsent = expected?.complexScriptPropertyAbsences?.includes(property) === true;
    if (currentIsAbsent !== expectedIsAbsent && currentIsAbsent) {
      Reflect.deleteProperty(formatting, property);
    }
  }
};
var reconcileAuthoredFormatting = ({
  authoredFormatting,
  currentOverrideAttrs,
  inheritedFormatting,
  observedFormatting
}) => {
  const hasAuthoredFormatting = Object.keys(authoredFormatting).length > 0;
  if (currentOverrideAttrs === undefined && !hasAuthoredFormatting && hasOnlyCarrierlessVisualFormatting(observedFormatting)) {
    if (sameVisualFormatting(observedFormatting, inheritedFormatting)) {
      return authoredFormatting;
    }
    if (observedFormatting.fontFamily === undefined && sameVisualFormatting(inheritedFormatting, undefined)) {
      return observedFormatting;
    }
  }
  const expectedFormatting = hasAuthoredFormatting ? mergeTextFormatting(inheritedFormatting, authoredFormatting) : inheritedFormatting;
  const changedGroups = changedVisualFormattingGroups(observedFormatting, expectedFormatting);
  const reconciled = { ...authoredFormatting };
  for (const property of Object.keys(RUN_FORMATTING_VISUAL_GROUPS)) {
    const group = RUN_FORMATTING_VISUAL_GROUPS[property];
    if (group === null || !changedGroups.has(group)) {
      continue;
    }
    Reflect.deleteProperty(reconciled, property);
    if (VISUAL_BOOLEAN_FORMATTING_PROPERTIES.has(property)) {
      const observed = observedFormatting[property] === true;
      const inherited = inheritedFormatting?.[property] === true;
      if (observed !== inherited) {
        Reflect.set(reconciled, property, observed);
      }
      continue;
    }
    const observed = observedFormatting[property];
    if (observed === undefined) {
      continue;
    }
    if (property === "fontFamily") {
      const difference = fontFamilyDifference(observed, inheritedFormatting?.fontFamily);
      if (difference) {
        reconciled.fontFamily = difference;
      }
      continue;
    }
    if (!sameFormattingValue(observed, inheritedFormatting?.[property])) {
      Reflect.set(reconciled, property, observed);
    }
  }
  if (currentOverrideAttrs !== undefined) {
    reconcileOverrideSignals(reconciled, currentOverrideAttrs, expectedRunFormattingOverrideAttrs(authoredFormatting), inheritedFormatting, observedFormatting);
  }
  return reconciled;
};
function marksToTextFormatting(marks, options) {
  const formatting = {};
  let directOverrideFormatting;
  let directFontProperties;
  let characterStyleId;
  let runFormattingOverrideMark;
  let currentOverrideAttrs;
  for (const mark of marks) {
    switch (mark.type.name) {
      case "bold":
        formatting.bold = true;
        break;
      case "italic":
        formatting.italic = true;
        break;
      case "underline": {
        const attrs = expectUnderlineMarkAttrs(mark);
        const uline = {
          style: attrs.style || "single"
        };
        if (attrs.color) {
          uline.color = attrs.color;
        }
        formatting.underline = uline;
        break;
      }
      case "strike":
        if (expectStrikeMarkAttrs(mark).double) {
          formatting.doubleStrike = true;
        } else {
          formatting.strike = true;
        }
        break;
      case "textColor": {
        const attrs = expectTextColorMarkAttrs(mark);
        const colorVal = {};
        if (attrs.rgb) {
          colorVal.rgb = attrs.rgb;
        }
        if (attrs.themeColor) {
          colorVal.themeColor = attrs.themeColor;
        }
        if (attrs.themeTint) {
          colorVal.themeTint = attrs.themeTint;
        }
        if (attrs.themeShade) {
          colorVal.themeShade = attrs.themeShade;
        }
        formatting.color = colorVal;
        break;
      }
      case "highlight":
        formatting.highlight = expectHighlightMarkAttrs(mark).color;
        break;
      case "runShading":
        formatting.shading = runShadingAttrsToShading(expectRunShadingMarkAttrs(mark));
        break;
      case "fontSize": {
        const attrs = expectFontSizeMarkAttrs(mark);
        formatting.fontSize = attrs.size;
        break;
      }
      case "fontFamily": {
        const attrs = expectFontFamilyMarkAttrs(mark);
        const ff = {};
        if (attrs.ascii) {
          ff.ascii = attrs.ascii;
        }
        if (attrs.hAnsi) {
          ff.hAnsi = attrs.hAnsi;
        }
        if (attrs.eastAsia) {
          ff.eastAsia = attrs.eastAsia;
        }
        if (attrs.hint) {
          ff.hint = attrs.hint;
        }
        if (attrs.cs) {
          ff.cs = attrs.cs;
        }
        if (attrs.asciiTheme) {
          ff.asciiTheme = attrs.asciiTheme;
        }
        if (attrs.hAnsiTheme) {
          ff.hAnsiTheme = attrs.hAnsiTheme;
        }
        if (attrs.eastAsiaTheme) {
          ff.eastAsiaTheme = attrs.eastAsiaTheme;
        }
        if (attrs.csTheme) {
          ff.csTheme = attrs.csTheme;
        }
        formatting.fontFamily = ff;
        break;
      }
      case "language": {
        const attrs = expectLanguageMarkAttrs(mark);
        formatting.language = {
          ...attrs.val ? { val: attrs.val } : {},
          ...attrs.eastAsia ? { eastAsia: attrs.eastAsia } : {},
          ...attrs.bidi ? { bidi: attrs.bidi } : {}
        };
        break;
      }
      case "superscript":
        formatting.vertAlign = "superscript";
        break;
      case "subscript":
        formatting.vertAlign = "subscript";
        break;
      case "allCaps":
        formatting.allCaps = true;
        break;
      case "smallCaps":
        formatting.smallCaps = true;
        break;
      case "characterSpacing": {
        const attrs = expectCharacterSpacingMarkAttrs(mark);
        if (attrs.spacing !== undefined) {
          formatting.spacing = attrs.spacing;
        }
        if (attrs.position !== undefined) {
          formatting.position = attrs.position;
        }
        const horizontalScale = normalizeHorizontalScalePercent(attrs.scale);
        if (horizontalScale !== undefined) {
          formatting.scale = horizontalScale;
        }
        if (attrs.kerning !== undefined) {
          formatting.kerning = attrs.kerning;
        }
        break;
      }
      case "emboss":
        formatting.emboss = true;
        break;
      case "imprint":
        formatting.imprint = true;
        break;
      case "hidden":
        formatting.hidden = true;
        break;
      case "textShadow":
        formatting.shadow = true;
        break;
      case "emphasisMark":
        formatting.emphasisMark = expectEmphasisMarkAttrs(mark).type || "dot";
        break;
      case "textOutline":
        formatting.outline = true;
        break;
      case "rtl":
        formatting.rtl = true;
        break;
      case "textEffect":
        formatting.effect = expectTextEffectMarkAttrs(mark).effect;
        break;
      case "runFormattingOverride":
        runFormattingOverrideMark = mark;
        break;
      case "characterStyle": {
        const attrs = expectCharacterStyleMarkAttrs(mark);
        formatting.styleId = attrs.styleId;
        characterStyleId = attrs.styleId;
        break;
      }
      default:
        break;
    }
  }
  let authoredFormatting = {};
  if (runFormattingOverrideMark) {
    const overrideAttrs = expectRunFormattingOverrideMarkAttrs(runFormattingOverrideMark);
    currentOverrideAttrs = overrideAttrs;
    directFontProperties = overrideAttrs.directFontProperties;
    directOverrideFormatting = {};
    applyRunFormattingOverrideAttrs(directOverrideFormatting, overrideAttrs);
    for (const property of directFontProperties ?? []) {
      const value = formatting[property];
      if (value !== undefined) {
        Reflect.set(directOverrideFormatting, property, value);
      }
    }
    authoredFormatting = authoredRunFormattingFromAttrs(overrideAttrs) ?? directOverrideFormatting;
  }
  if (characterStyleId !== undefined && !options?.styleResolver) {
    const conservativeFormatting = mergeTextFormatting(formatting, directOverrideFormatting) ?? {};
    for (const property of currentOverrideAttrs?.complexScriptPropertyAbsences ?? []) {
      Reflect.deleteProperty(conservativeFormatting, property);
    }
    return {
      ...writableCopy(conservativeFormatting),
      styleId: characterStyleId
    };
  }
  const runContext = {
    baseParagraphFormatting: options?.baseParagraphFormatting,
    paragraphFormatting: options?.inheritedFormatting
  };
  const paragraphFormatting = paragraphFormattingForRun({
    context: runContext,
    marks
  });
  const inheritedFormatting = resolveEffectiveRunStyleFormatting({
    marks,
    paragraphFormatting,
    ...options?.styleResolver !== undefined ? { styleResolver: options.styleResolver } : {}
  });
  const reconciled = reconcileAuthoredFormatting({
    authoredFormatting,
    currentOverrideAttrs,
    inheritedFormatting,
    observedFormatting: formatting
  });
  return {
    ...reconciled,
    ...characterStyleId !== undefined ? { styleId: characterStyleId } : {}
  };
}
export {
  marksToTextFormatting,
  runFormattingPatchFromMarks,
  sameFormattingValue
};
