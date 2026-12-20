// src/fonts/fontsourceFaces.ts
import { bytesToDataUrl } from "../utils/base64.js";
import { cssString } from "../utils/cssString.js";
import { FONT_MAPPING } from "../utils/fontLoader.js";
import { parseFontFamilyList, resolveFontFamily } from "../utils/fontResolver.js";
import { decodeText } from "../utils/textEncoding.js";
import {
  ARABIC_FALLBACK_FAMILY,
  BUNDLED_FAMILY_GENERICS,
  BUNDLED_WEIGHTS,
  bundledFontFilePath,
  FALLBACK_FAMILIES,
  FONTSOURCE_PACKAGES,
  GENERIC_STAND_INS,
  MEASURED_SUBSETS,
  UNICODE_RANGE_FILE
} from "./bundledFonts.js";
import { parseSfnt } from "./sfnt/parse.js";
import { toSfntBytes } from "./sfnt/woff.js";
var SUBSET_PRIORITY = MEASURED_SUBSETS;
var [REGULAR_WEIGHT, BOLD_WEIGHT] = BUNDLED_WEIGHTS;
var GENERIC_FAMILIES = GENERIC_STAND_INS;
var isBundledFamily = (name) => Object.hasOwn(FONTSOURCE_PACKAGES, name);
var isGenericFamily = (name) => Object.hasOwn(GENERIC_FAMILIES, name);
var familyIndexEntries = () => {
  const entries = [];
  for (const [generic, bundledFamily] of Object.entries(GENERIC_FAMILIES)) {
    entries.push([generic, { bundledFamily, classification: "fallback" }]);
  }
  for (const [authored, mapped] of Object.entries(FONT_MAPPING)) {
    if (isBundledFamily(mapped)) {
      entries.push([
        authored.toLowerCase(),
        { bundledFamily: mapped, classification: "mapped" }
      ]);
      continue;
    }
    if (isGenericFamily(mapped)) {
      entries.push([
        authored.toLowerCase(),
        { bundledFamily: GENERIC_FAMILIES[mapped], classification: "fallback" }
      ]);
    }
  }
  for (const family of Object.keys(FONTSOURCE_PACKAGES)) {
    if (isBundledFamily(family)) {
      entries.push([
        family.toLowerCase(),
        { bundledFamily: family, classification: "exact" }
      ]);
    }
  }
  return entries;
};
var FAMILY_INDEX = new Map(familyIndexEntries());
var bundledFamilyAliases = () => [
  ...Object.keys(FONTSOURCE_PACKAGES),
  ...Object.keys(FONT_MAPPING).filter((authored) => FAMILY_INDEX.has(authored.toLowerCase()))
].sort((a, b) => a.localeCompare(b, "en"));
var PROBED_CODE_POINTS = 131072;
var rangesOf = (codePoints) => {
  const ranges = [];
  let first = -1;
  let last = -1;
  for (const codePoint of codePoints) {
    if (codePoint === last + 1 && first !== -1) {
      last = codePoint;
      continue;
    }
    if (first !== -1)
      ranges.push([first, last]);
    first = codePoint;
    last = codePoint;
  }
  if (first !== -1)
    ranges.push([first, last]);
  return ranges;
};
var parseBinary = (bytes) => {
  const sfnt = toSfntBytes(bytes);
  if (sfnt.isErr())
    return null;
  const font = parseSfnt(sfnt.value);
  return font.isErr() ? null : font.value;
};
var weightOf = (bold) => bold ? BOLD_WEIGHT : REGULAR_WEIGHT;
var RANGE_TOKEN_RE = /^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/u;
var parseRangeToken = (token) => {
  const match = RANGE_TOKEN_RE.exec(token.trim());
  if (match === null)
    return [];
  const first = Number.parseInt(match[1] ?? "", 16);
  const last = match[2] === undefined ? first : Number.parseInt(match[2], 16);
  if (Number.isNaN(first) || Number.isNaN(last))
    return [];
  const range = [first, last];
  return [range];
};
var parseRangeList = (declared) => declared.split(",").flatMap(parseRangeToken);
var parseDeclaredRanges = (bytes) => {
  const ranges = new Map;
  const parsed = JSON.parse(decodeText(bytes));
  if (typeof parsed !== "object" || parsed === null)
    return ranges;
  for (const [subset, declared] of Object.entries(parsed)) {
    if (typeof declared === "string") {
      ranges.set(subset, parseRangeList(declared));
    }
  }
  return ranges;
};
var withoutRange = (range, [start, end]) => {
  const [first, last] = range;
  if (end < first || start > last)
    return [range];
  const remainder = [];
  if (start > first)
    remainder.push([first, start - 1]);
  if (end < last)
    remainder.push([end + 1, last]);
  return remainder;
};
var subtractRanges = (subject, taken) => {
  let remaining = subject;
  for (const range of taken) {
    remaining = remaining.flatMap((candidate) => withoutRange(candidate, range));
  }
  return remaining;
};
var hex = (codePoint) => codePoint.toString(16).toUpperCase().padStart(4, "0");
var formatRangeList = (ranges) => ranges.map(([first, last]) => first === last ? `U+${hex(first)}` : `U+${hex(first)}-${hex(last)}`).join(",");
var FACE_VARIANTS = [
  { weight: REGULAR_WEIGHT, italic: false },
  { weight: REGULAR_WEIGHT, italic: true },
  { weight: BOLD_WEIGHT, italic: false },
  { weight: BOLD_WEIGHT, italic: true }
];
var WOFF_MEDIA_TYPE = "font/woff";
var fontFaceRule = ({
  family,
  dataUrl,
  weight,
  italic,
  unicodeRange
}) => [
  "@font-face {",
  `  font-family: ${cssString(family)};`,
  `  src: url(${dataUrl}) format("woff");`,
  `  font-weight: ${String(weight)};`,
  `  font-style: ${italic ? "italic" : "normal"};`,
  `  unicode-range: ${formatRangeList(unicodeRange)};`,
  "  font-display: block;",
  "}"
].join(`
`);
var createFontsourceFaces = (files) => {
  const fileCache = new Map;
  const faceCache = new Map;
  const rangeCache = new Map;
  const dataUrlCache = new Map;
  const parsedCache = new Map;
  const coverageCache = new Map;
  const fallbackRangeCache = new Map;
  const read = (packageName, relativePath) => {
    const key = `${packageName}/${relativePath}`;
    const cached = fileCache.get(key);
    if (cached !== undefined)
      return cached;
    const bytes = files.read(packageName, relativePath);
    fileCache.set(key, bytes);
    return bytes;
  };
  const readWoff = (packageName, subset, weight, style) => read(packageName, bundledFontFilePath({
    packageName,
    subset,
    weight,
    style,
    format: "woff"
  }));
  const subsetBinaries = (packageName, weight, style) => SUBSET_PRIORITY.flatMap((subset) => {
    const bytes = readWoff(packageName, subset, weight, style);
    return bytes === null ? [] : [{ kind: "subset", subset, bytes }];
  });
  const fallbackBinaries = (bundled, weight, style, script) => {
    const standIn = GENERIC_STAND_INS[BUNDLED_FAMILY_GENERICS[bundled]];
    const text = standIn === bundled ? [] : subsetBinaries(FONTSOURCE_PACKAGES[standIn], weight, style);
    const arabicPackage = FONTSOURCE_PACKAGES[ARABIC_FALLBACK_FAMILY];
    const arabicBytes = bundled === ARABIC_FALLBACK_FAMILY ? null : readWoff(arabicPackage, "arabic", weight, style) ?? readWoff(arabicPackage, "arabic", REGULAR_WEIGHT, "normal");
    const arabic = arabicBytes === null ? [] : [arabicBytes];
    const symbols = Object.values(FALLBACK_FAMILIES).flatMap(({ packageName, subset }) => {
      const bytes = readWoff(packageName, subset, REGULAR_WEIGHT, "normal");
      return bytes === null ? [] : [bytes];
    });
    const ordered = script === "Arab" ? [...arabic, ...text.map(({ bytes }) => bytes), ...symbols] : [...text.map(({ bytes }) => bytes), ...arabic, ...symbols];
    return ordered.map((bytes) => ({ kind: "fallback", bytes }));
  };
  const resolveFamily = (family, fallbacks) => {
    const key = family.trim().toLowerCase();
    const direct = FAMILY_INDEX.get(key);
    if ((key === "verdana" || key === "segoe ui") && direct?.classification === "mapped" && fallbacks) {
      const substitute = direct.bundledFamily.toLowerCase();
      const position = fallbacks.findIndex((name) => name.trim().toLowerCase() === substitute);
      for (const name of position > 0 ? fallbacks.slice(0, position) : []) {
        const earlier = FAMILY_INDEX.get(name.trim().toLowerCase());
        if (earlier && earlier.classification !== "fallback" && earlier.bundledFamily !== direct.bundledFamily) {
          return {
            bundledFamily: earlier.bundledFamily,
            classification: "fallback"
          };
        }
      }
    }
    if (direct !== undefined)
      return direct;
    for (const candidate of fallbacks ?? []) {
      const match = FAMILY_INDEX.get(candidate.trim().toLowerCase());
      if (match)
        return {
          bundledFamily: match.bundledFamily,
          classification: "fallback"
        };
    }
    for (const candidate of parseFontFamilyList(resolveFontFamily(family).cssFallback)) {
      const resolved = FAMILY_INDEX.get(candidate.trim().toLowerCase());
      if (resolved !== undefined) {
        return {
          bundledFamily: resolved.bundledFamily,
          classification: "fallback"
        };
      }
    }
    return null;
  };
  const resolveFace = ({
    family,
    weight,
    italic,
    script,
    fallbacks
  }) => {
    const resolved = resolveFamily(family, fallbacks);
    if (resolved === null) {
      return { resolved: null, binaries: [] };
    }
    const { bundledFamily } = resolved;
    const packageName = FONTSOURCE_PACKAGES[bundledFamily];
    const style = italic ? "italic" : "normal";
    const key = `${packageName}|${String(weight)}|${style}|${script === "Arab" ? "Arab" : ""}`;
    const cached = faceCache.get(key);
    if (cached !== undefined) {
      return { resolved, binaries: cached };
    }
    const own = subsetBinaries(packageName, weight, style);
    const binaries = own.length === 0 ? [] : [...own, ...fallbackBinaries(bundledFamily, weight, style, script)];
    faceCache.set(key, binaries);
    return { resolved, binaries };
  };
  const faceOptionsOf = ({
    family,
    bold,
    italic,
    script,
    fallbacks
  }) => ({
    family,
    weight: weightOf(bold),
    italic,
    ...script === undefined ? {} : { script },
    ...fallbacks === undefined ? {} : { fallbacks }
  });
  const declaredRanges = (packageName) => {
    const cached = rangeCache.get(packageName);
    if (cached !== undefined)
      return cached;
    const bytes = read(packageName, UNICODE_RANGE_FILE);
    const ranges = bytes === null ? new Map : parseDeclaredRanges(bytes);
    rangeCache.set(packageName, ranges);
    return ranges;
  };
  const dataUrlOf = (bytes) => {
    const cached = dataUrlCache.get(bytes);
    if (cached !== undefined)
      return cached;
    const encoded = bytesToDataUrl(bytes, WOFF_MEDIA_TYPE);
    dataUrlCache.set(bytes, encoded);
    return encoded;
  };
  const parsed = (bytes) => {
    if (parsedCache.has(bytes))
      return parsedCache.get(bytes) ?? null;
    const font = parseBinary(bytes);
    parsedCache.set(bytes, font);
    return font;
  };
  const coverage = (bytes) => {
    const cached = coverageCache.get(bytes);
    if (cached !== undefined)
      return cached;
    const font = parsed(bytes);
    const mapped = [];
    if (font !== null) {
      for (let codePoint = 0;codePoint < PROBED_CODE_POINTS; codePoint++) {
        if (font.glyphIdFor(codePoint) !== 0)
          mapped.push(codePoint);
      }
    }
    coverageCache.set(bytes, mapped);
    return mapped;
  };
  const fallbackRanges = (binaries, key) => {
    const cached = fallbackRangeCache.get(key);
    if (cached !== undefined)
      return cached;
    const ranges = new Map;
    const earlier = [];
    for (const binary of binaries) {
      if (binary.kind === "fallback") {
        ranges.set(binary.bytes, rangesOf(coverage(binary.bytes).filter((codePoint) => earlier.every((font) => font.glyphIdFor(codePoint) === 0))));
      }
      const font = parsed(binary.bytes);
      if (font !== null)
        earlier.push(font);
    }
    fallbackRangeCache.set(key, ranges);
    return ranges;
  };
  const variantRules = ({
    family,
    weight,
    italic,
    withFallbacks
  }) => {
    const { resolved, binaries } = resolveFace({ family, weight, italic });
    if (resolved === null)
      return [];
    const packageName = FONTSOURCE_PACKAGES[resolved.bundledFamily];
    const ranges = declaredRanges(packageName);
    const rules = [];
    const taken = [];
    for (const binary of binaries) {
      if (binary.kind === "fallback" && !withFallbacks)
        continue;
      const unicodeRange = binary.kind === "subset" ? subtractRanges(ranges.get(binary.subset) ?? [], taken) : fallbackRanges(binaries, `${packageName}|${String(weight)}|${String(italic)}`).get(binary.bytes) ?? [];
      if (unicodeRange.length === 0)
        continue;
      rules.push(fontFaceRule({
        family,
        dataUrl: dataUrlOf(binary.bytes),
        weight,
        italic,
        unicodeRange
      }));
      if (binary.kind === "subset")
        taken.push(...unicodeRange);
    }
    return rules;
  };
  return {
    source: {
      load: (request) => resolveFace(faceOptionsOf(request)).binaries.map(({ bytes }) => bytes)
    },
    preflight: (request) => {
      const { resolved, binaries } = resolveFace(faceOptionsOf(request));
      if (resolved === null || binaries.length === 0) {
        return { classification: "missing", bundledFamily: null };
      }
      return {
        classification: resolved.classification,
        bundledFamily: resolved.bundledFamily
      };
    },
    fontFaceCss: (options = {}) => {
      const declared = new Map;
      for (const family of bundledFamilyAliases()) {
        declared.set(family.trim().toLowerCase(), {
          family: family.trim(),
          withFallbacks: false
        });
      }
      for (const family of options.families ?? []) {
        declared.set(family.trim().toLowerCase(), {
          family: family.trim(),
          withFallbacks: true
        });
      }
      return [...declared.values()].flatMap(({ family, withFallbacks }) => FACE_VARIANTS.flatMap(({ weight, italic }) => variantRules({ family, weight, italic, withFallbacks }))).join(`
`);
    }
  };
};
export {
  FONTSOURCE_PACKAGES,
  createFontsourceFaces,
  cssString
};
