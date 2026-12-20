// src/fonts/headlessMeasure.ts
import { Result, TaggedError } from "better-result";
import {
  composeRunMeasurement,
  composeTextWidth
} from "../layout-engine/measure/advanceComposition.js";
import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  getResolvedData,
  ptToPx
} from "../layout-engine/measure/measureHelpers.js";
import { setMeasureProvider } from "../layout-engine/measure/measureProvider.js";
import {
  advancesPerCodePointPx,
  needsShaping,
  placeRun
} from "../shaping/placeRun.js";
import { resolvedShaper } from "../shaping/shaper.js";
import { parseFontFamilyList } from "../utils/fontResolver.js";
import { detectRunScript } from "../utils/scriptSegments.js";
import { parseSfnt } from "./sfnt/parse.js";
import { isAatOnlyShapingFont } from "./sfnt/tables.js";
import { toSfntBytes } from "./sfnt/woff.js";
var HeadlessMeasureErrorBase = TaggedError("HeadlessMeasureError");

class HeadlessMeasureError extends HeadlessMeasureErrorBase {
}
var ASCENT_PROBE = "H";
var DESCENT_PROBE = "g";
var FALLBACK_ASCENT_RATIO = 0.8;
var FALLBACK_DESCENT_RATIO = 0.2;
var REGULAR_WEIGHT = 400;
var BOLD_WEIGHT = 700;
var weightOf = (bold) => bold ? BOLD_WEIGHT : REGULAR_WEIGHT;
var faceKey = ({
  family,
  bold,
  italic,
  fallbacks,
  script
}) => `${family}\x00${bold ? "b" : ""}${italic ? "i" : ""}\x00${script ?? ""}\x00${fallbacks?.join("\x00") ?? ""}`;
var fallbacksFor = (family, style) => {
  const stack = parseFontFamilyList(getResolvedData(family, style).cssFallback);
  const normalized = family.trim().toLowerCase();
  const fallbacks = stack.at(0)?.trim().toLowerCase() === normalized ? stack.slice(1) : stack;
  return fallbacks.length === 0 ? undefined : fallbacks;
};
var requestFor = (style, text) => {
  const family = style.fontFamily ?? DEFAULT_FONT_FAMILY;
  const fallbacks = fallbacksFor(family, style);
  const script = text === undefined ? undefined : detectRunScript(text);
  return {
    family,
    bold: style.bold ?? false,
    italic: style.italic ?? false,
    ...fallbacks === undefined ? {} : { fallbacks },
    ...script === undefined ? {} : { script }
  };
};
var usesAatOnlyFace = (face, text) => {
  if (face.aatOnlyFonts.size === 0) {
    return false;
  }
  if (text === undefined || text.length === 0) {
    return face.primary !== null && face.aatOnlyFonts.has(face.primary);
  }
  for (const char of text) {
    const font = coveringFont(face, char.codePointAt(0)) ?? face.primary;
    if (font !== null && face.aatOnlyFonts.has(font)) {
      return true;
    }
  }
  return false;
};
var coveringFont = (face, codePoint) => {
  for (const font of face.fonts) {
    if (font.glyphIdFor(codePoint) !== 0) {
      return font;
    }
  }
  return null;
};
var segmentByBinary = (face, text) => {
  const segments = [];
  let current = null;
  for (const character of text) {
    const font = coveringFont(face, character.codePointAt(0)) ?? face.primary;
    if (current === null || current.font !== font) {
      current = { font, text: character };
      segments.push(current);
      continue;
    }
    current.text += character;
  }
  return segments;
};
var createFaceCache = (source) => {
  const faces = new Map;
  const substitutions = [];
  const record = (request, reason) => {
    substitutions.push({ requested: request, reason });
  };
  const decode = (request, bytes) => {
    const sfnt = toSfntBytes(bytes);
    if (sfnt.isErr()) {
      record(request, sfnt.error.message);
      return null;
    }
    const parsed = parseSfnt(sfnt.value);
    if (parsed.isErr()) {
      record(request, parsed.error.message);
      return null;
    }
    return parsed.value;
  };
  const load = (request) => {
    const key = faceKey(request);
    const cached = faces.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const binaries = source.load(request);
    if (binaries.length === 0) {
      record(request, "The font source has no binary for this face.");
    }
    const fonts = binaries.flatMap((bytes) => {
      const font = decode(request, bytes);
      return font === null ? [] : [font];
    });
    const aatOnlyFonts = new Set(fonts.filter((font) => isAatOnlyShapingFont(font.bytes)));
    const loaded = {
      fonts,
      primary: fonts.at(0) ?? null,
      aatOnlyFonts
    };
    faces.set(key, loaded);
    return loaded;
  };
  const readSubstitutions = () => substitutions;
  return { load, substitutions: readSubstitutions };
};
var EMPTY_AAT_SET = new Set;
var advanceOfText = (face, text, fontSizePx, shaper, weight) => {
  if (shaper !== null && needsShaping(text)) {
    return shapedAdvanceOfText(face, text, fontSizePx, shaper, weight);
  }
  let total = 0;
  for (const char of text) {
    const cp = char.codePointAt(0);
    const font = coveringFont(face, cp) ?? face.primary;
    if (font === null) {
      total += fontSizePx * 0.5;
      continue;
    }
    total += font.advanceWidthFor(font.glyphIdFor(cp)) * fontSizePx / font.unitsPerEm;
  }
  return total;
};
var shapedAdvanceOfText = (face, text, fontSizePx, shaper, weight) => {
  let total = 0;
  for (const segment of segmentByBinary(face, text)) {
    if (segment.font === null) {
      total += fontSizePx * 0.5 * [...segment.text].length;
      continue;
    }
    if (!needsShaping(segment.text)) {
      total += advanceOfText({
        fonts: [segment.font],
        primary: segment.font,
        aatOnlyFonts: EMPTY_AAT_SET
      }, segment.text, fontSizePx, null, weight);
      continue;
    }
    for (const glyph of placeRun({
      shaper,
      font: segment.font.bytes,
      text: segment.text,
      fontSizePx,
      weight
    })) {
      total += glyph.xAdvancePx;
    }
  }
  return total;
};
var advancesOfText = (face, text, fontSizePx, shaper, weight) => {
  const advances = [];
  for (const segment of segmentByBinary(face, text)) {
    const characters = [...segment.text];
    if (segment.font === null || !needsShaping(segment.text)) {
      const single = {
        fonts: segment.font === null ? [] : [segment.font],
        primary: segment.font,
        aatOnlyFonts: EMPTY_AAT_SET
      };
      for (const character of characters) {
        advances.push(advanceOfText(single, character, fontSizePx, null, weight));
      }
      continue;
    }
    const placed = placeRun({
      shaper,
      font: segment.font.bytes,
      text: segment.text,
      fontSizePx,
      weight
    });
    advances.push(...advancesPerCodePointPx(placed, characters.length));
  }
  return advances;
};
var createAdvancesOf = (faces, shaperNow) => (text, style) => {
  const shaper = shaperNow();
  const request = requestFor(style, text);
  const face = faces.load(request);
  const fontSizePx = ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE);
  const weight = weightOf(request.bold);
  if (shaper === null) {
    return [...text].map((character) => advanceOfText(face, character, fontSizePx, null, weight));
  }
  return advancesOfText(face, text, fontSizePx, shaper, weight);
};
var createAdvanceOf = (faces, shaperNow) => (text, style) => {
  const request = requestFor(style, text);
  return advanceOfText(faces.load(request), text, ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE), shaperNow(), weightOf(request.bold));
};
var probeInk = (font, probe) => {
  const cp = probe.codePointAt(0);
  if (cp === undefined) {
    return null;
  }
  const bounds = font.glyphBoundsFor(font.glyphIdFor(cp));
  return bounds === null ? null : { yMin: bounds.yMin, yMax: bounds.yMax };
};
var createGetFontMetrics = (faces) => (style) => {
  const fontSize = style.fontSize ?? DEFAULT_FONT_SIZE;
  const fontFamily = style.fontFamily ?? DEFAULT_FONT_FAMILY;
  const fontSizePx = ptToPx(fontSize);
  const loaded = faces.load(requestFor(style));
  let ascent = fontSizePx * FALLBACK_ASCENT_RATIO;
  let descent = fontSizePx * FALLBACK_DESCENT_RATIO;
  let fontBoxAscent = ascent;
  let fontBoxDescent = descent;
  const primary = loaded.primary;
  if (primary !== null) {
    const scale = fontSizePx / primary.unitsPerEm;
    const ascentInk = probeInk(primary, ASCENT_PROBE);
    const descentInk = probeInk(primary, DESCENT_PROBE);
    if (ascentInk !== null) {
      ascent = ascentInk.yMax * scale;
    }
    if (descentInk !== null) {
      descent = -descentInk.yMin * scale;
    }
    fontBoxAscent = primary.ascender * scale;
    fontBoxDescent = -primary.descender * scale;
  }
  return {
    fontSize,
    ascent,
    descent,
    fontBoxAscent,
    fontBoxDescent,
    lineHeight: Math.max(fontSizePx, ascent + descent),
    fontFamily,
    singleLineRatio: getResolvedData(fontFamily, style).singleLineRatio
  };
};
var createHeadlessMeasureProvider = (source, options = {}) => {
  const faces = createFaceCache(source);
  const browserFallback = options.browserFallback ?? null;
  const shaperNow = () => options.shaper === undefined ? resolvedShaper() : options.shaper;
  const advanceOf = createAdvanceOf(faces, shaperNow);
  const advancesOf = createAdvancesOf(faces, shaperNow);
  const headlessGetFontMetrics = createGetFontMetrics(faces);
  const shouldDelegateToBrowser = (style, text) => browserFallback !== null && usesAatOnlyFace(faces.load(requestFor(style, text)), text);
  const getFontMetrics = (style) => shouldDelegateToBrowser(style) && browserFallback !== null ? browserFallback.getFontMetrics(style) : headlessGetFontMetrics(style);
  const measureTextWidth = (text, style) => shouldDelegateToBrowser(style, text) && browserFallback !== null ? browserFallback.measureTextWidth(text, style) : composeTextWidth({ text, style, advanceOf });
  const measureText = (text, style) => {
    if (shouldDelegateToBrowser(style, text) && browserFallback !== null) {
      return browserFallback.measureText(text, style);
    }
    const metrics = getFontMetrics(style);
    return {
      width: measureTextWidth(text, style),
      height: metrics.ascent + metrics.descent,
      ascent: metrics.ascent,
      descent: metrics.descent
    };
  };
  const measureRun = (text, style) => shouldDelegateToBrowser(style, text) && browserFallback !== null ? browserFallback.measureRun(text, style) : composeRunMeasurement({
    text,
    style,
    metrics: getFontMetrics(style),
    advanceOf,
    advancesOf
  });
  return {
    provider: { getFontMetrics, measureTextWidth, measureText, measureRun },
    substitutions: faces.substitutions
  };
};
var installHeadlessMeasureProvider = (source, options = {}) => {
  const headless = createHeadlessMeasureProvider(source, options);
  setMeasureProvider(headless.provider);
  return headless;
};
var assertNoSubstitutions = (headless) => {
  const substitutions = headless.substitutions();
  if (substitutions.length === 0) {
    return Result.ok(undefined);
  }
  const listed = substitutions.map(({ requested, reason }) => `${requested.family} (${reason})`).join(", ");
  return Result.err(new HeadlessMeasureError({
    message: `The font source could not supply ${substitutions.length} face(s): ${listed}`
  }));
};
export {
  HeadlessMeasureError,
  assertNoSubstitutions,
  createHeadlessMeasureProvider,
  installHeadlessMeasureProvider
};
