// src/docx/server/templatePlan/labels.ts
import { finalizeParagraphFormatting } from "@stll/docx-core";
import { bulletMarkerFontName, bulletTextFace } from "../../bulletMarkers.js";
import {
  computeListMarker
} from "../../listMarkerComputation.js";
import { resolveListTemplateWithComponents } from "../../listTemplate.js";
import { computeListRendering } from "../../numberingParser.js";
import {
  mergeParagraphNumbering,
  paragraphNumberingReference,
  resolveParagraphNumbering
} from "../../numberingReference.js";
import { englishCardinal, englishOrdinal } from "./spelledNumbers.js";
var NO_LABEL = {
  label: null,
  numbering: null,
  numberOnly: null,
  paragraphNumber: null,
  asText: null
};
var PLAIN_FORMATS = new Set([
  "none",
  "decimal",
  "decimalZero",
  "upperRoman",
  "lowerRoman",
  "upperLetter",
  "lowerLetter"
]);
var SPELLED = {
  en: { cardinalText: englishCardinal, ordinalText: englishOrdinal }
};
var BY_LANGUAGE = new Set([
  "ordinal",
  "cardinalText",
  "ordinalText"
]);
var LEVEL_PLACEHOLDER = /%([1-9])/gu;
var bulletFacts = ({ isBullet, markerFormatting }, mark) => {
  if (!isBullet) {
    return {};
  }
  const face = bulletTextFace(mark, bulletMarkerFontName(markerFormatting));
  return face === undefined ? { bullet: true } : { bullet: true, bulletFont: face };
};
var PRIVATE_USE = /[\uE000-\uF8FF]/u;
var bulletAsText = (label, suffix) => label.trim() === "" || PRIVATE_USE.test(label) ? null : { label, suffix: suffix ?? "tab" };
var labelAsText = ({
  label,
  template,
  levelFormats,
  suffix,
  writtenKnown
}) => {
  if (label.trim() === "") {
    return null;
  }
  for (const [, digit] of template.matchAll(LEVEL_PLACEHOLDER)) {
    const format = levelFormats?.[Number(digit) - 1];
    const plain = format !== undefined && (PLAIN_FORMATS.has(format) || BY_LANGUAGE.has(format) && writtenKnown);
    if (!plain) {
      return null;
    }
  }
  return { label, suffix: suffix ?? "tab" };
};
var styleNumbering = (styleId, styles, numbering) => {
  if (styleId === null) {
    return;
  }
  const stated = styles.get(styleId)?.pPr?.numPr;
  if (stated === undefined || stated.kind !== "reference" || stated.ilvl !== undefined || numbering === null) {
    return stated;
  }
  const abstractNumId = numbering.getAbstractNumId(stated.numId);
  const abstract = abstractNumId === null ? null : numbering.getAbstract(abstractNumId);
  const levelByStyle = new Map((abstract?.levels ?? []).flatMap(({ pStyle, ilvl }) => pStyle === undefined ? [] : [[pStyle, ilvl]]));
  let cursor = styleId;
  const seen = new Set;
  while (cursor !== undefined && !seen.has(cursor)) {
    seen.add(cursor);
    const ilvl = levelByStyle.get(cursor);
    if (ilvl !== undefined) {
      return paragraphNumberingReference({ numId: stated.numId, ilvl });
    }
    cursor = styles.get(cursor)?.basedOn;
  }
  return stated;
};
var stripTrailingPeriods = (value) => value.replace(/\.+$/u, "");
var withPeriod = (value) => `${String(value)}.`;
var ORDINALS = {
  cs: withPeriod,
  de: withPeriod,
  fr: (value) => value === 1 ? "1er" : `${String(value)}e`,
  hu: withPeriod,
  pl: withPeriod
};
var primaryLanguage = (language) => language === null ? null : language.split(/[-_]/u).at(0)?.toLowerCase() ?? null;
var renderLabel = ({
  template,
  counters,
  levelFormats,
  forceDecimal,
  language
}) => {
  const rendered = resolveListTemplateWithComponents({
    template,
    counters,
    levelFormats,
    forceDecimal
  });
  const formatOf = (level) => forceDecimal ? undefined : levelFormats?.[level];
  const byLanguage = rendered.components.some(({ level }) => BY_LANGUAGE.has(formatOf(level) ?? ""));
  if (!byLanguage) {
    return { ...rendered, byLanguage: false, known: true };
  }
  const primary = primaryLanguage(language);
  const ordinal = primary === null ? undefined : ORDINALS[primary];
  const spelled = primary === null ? undefined : SPELLED[primary];
  const writerOf = (level) => {
    const format = formatOf(level);
    if (format === "ordinal") {
      return ordinal ?? (primary === "en" ? undefined : null);
    }
    if (format === "cardinalText" || format === "ordinalText") {
      return spelled?.[format] ?? null;
    }
    return;
  };
  let value = "";
  let cursor = 0;
  let known = true;
  const components = rendered.components.map((component) => {
    const { level, start, end } = component;
    value += rendered.value.slice(cursor, start);
    cursor = end;
    const writer = writerOf(level);
    const written = writer === undefined || writer === null ? null : writer(counters[level] ?? 0);
    if (writer === null || writer !== undefined && written === null) {
      known = false;
    }
    const moved = { ...component, start: value.length };
    value += written ?? rendered.value.slice(start, end);
    return { ...moved, end: value.length };
  });
  value += rendered.value.slice(cursor);
  return { value, components, byLanguage: true, known };
};
var numberOnlyLabel = ({ value, components }) => {
  let out = "";
  let cursor = 0;
  const literal = (text) => /\p{L}/u.test(text) ? "" : text.replaceAll(/\s+/gu, "");
  for (const { start, end } of components) {
    out += literal(value.slice(cursor, start)) + value.slice(start, end);
    cursor = end;
  }
  out += literal(value.slice(cursor));
  return stripTrailingPeriods(out.trim());
};
var createStyleLanguages = (styles) => {
  const resolved = new Map;
  return (styleId) => {
    if (styleId === null) {
      return null;
    }
    const walked = new Set;
    let language = null;
    let cursor = styleId;
    while (cursor !== undefined && !walked.has(cursor)) {
      const known = resolved.get(cursor);
      if (known !== undefined) {
        language = known;
        break;
      }
      walked.add(cursor);
      const style = styles.get(cursor);
      const stated = style?.rPr?.language?.val;
      if (stated !== undefined) {
        language = stated;
        break;
      }
      cursor = style?.basedOn;
    }
    for (const id of walked) {
      resolved.set(id, language);
    }
    return language;
  };
};
var createLabelCounter = ({
  numbering,
  styles,
  defaultStyleId,
  defaultLanguage = null
}) => {
  const counters = {
    numbering,
    listCounters: new Map,
    abstractCounters: new Map,
    startedLevels: new Set
  };
  const styleLanguage = createStyleLanguages(styles);
  return {
    next: ({ styleId, numPr, language = null, holdsOnlySectionMark }) => {
      const fromStyle = styleNumbering(styleId ?? defaultStyleId, styles, numbering);
      const inherits = fromStyle !== undefined && (numPr === undefined || numPr.kind === "levelOnly");
      const effective = inherits ? mergeParagraphNumbering(fromStyle, numPr) : numPr;
      const resolved = resolveParagraphNumbering(effective);
      const listRendering = numbering !== null && resolved.kind === "reference" ? computeListRendering({ numId: resolved.numId, ilvl: resolved.ilvl }, numbering) : null;
      const formatting = finalizeParagraphFormatting({
        ...numPr === undefined ? {} : { numPr },
        ...inherits ? { numPrFromStyle: fromStyle } : {}
      });
      const paragraph = {
        type: "paragraph",
        content: [],
        ...formatting === undefined ? {} : { formatting },
        ...listRendering === null ? {} : { listRendering },
        ...holdsOnlySectionMark ? { sectionProperties: {} } : {}
      };
      const template = listRendering?.marker ?? "";
      const advance = computeListMarker(paragraph, counters);
      if (advance === null || listRendering === null || numbering === null || resolved.kind !== "reference") {
        return NO_LABEL;
      }
      const abstractNumId = numbering.getAbstractNumId(resolved.numId);
      const rendered = renderLabel({
        template,
        counters: advance.counters,
        levelFormats: listRendering.levelNumFmts,
        forceDecimal: listRendering.isLegal === true,
        language: language ?? styleLanguage(styleId ?? defaultStyleId) ?? defaultLanguage
      });
      const label = rendered.byLanguage && rendered.known ? rendered.value : listRendering.marker;
      const numberingInfo = abstractNumId === null ? null : {
        numId: resolved.numId,
        ilvl: resolved.ilvl,
        abstractNumId,
        ...bulletFacts(listRendering, template),
        ...template === "" || listRendering.isBullet ? {} : { lvlText: template, numFmt: listRendering.numFmt },
        ...listRendering.isLegal === true ? { legal: true } : {}
      };
      if (listRendering.markerHidden === true) {
        return { ...NO_LABEL, numbering: numberingInfo };
      }
      if (listRendering.isBullet) {
        return {
          label,
          numbering: numberingInfo,
          numberOnly: null,
          paragraphNumber: null,
          asText: bulletAsText(label, listRendering.markerSuffix)
        };
      }
      return {
        label,
        numbering: numberingInfo,
        asText: labelAsText({
          label,
          template,
          levelFormats: listRendering.levelNumFmts,
          suffix: listRendering.markerSuffix,
          writtenKnown: rendered.known
        }),
        paragraphNumber: stripTrailingPeriods(label.trim()),
        numberOnly: numberOnlyLabel(rendered)
      };
    }
  };
};
export {
  createLabelCounter,
  styleNumbering
};
