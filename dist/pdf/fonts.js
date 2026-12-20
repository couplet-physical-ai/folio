// src/pdf/fonts.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { parseSfnt } from "../fonts/sfnt/parse.js";
import { subsetTrueType } from "../fonts/sfnt/subset.js";
import { toSfntBytes } from "../fonts/sfnt/woff.js";
import {
  isMirroredIn,
  needsShaping,
  placeRun
} from "../shaping/placeRun.js";
import {
  bytesToHex,
  decodeText,
  encodeUtf8,
  encodeUtf16BE
} from "../utils/textEncoding.js";
import {
  pdfArray,
  pdfAsciiString,
  pdfDict,
  pdfFlateStream,
  pdfName,
  pdfNumber,
  pdfNumberArray
} from "./objects.js";
var PdfFontErrorBase = TaggedError("PdfFontError");

class PdfFontError extends PdfFontErrorBase {
}
var TEXT_SPACE_UNITS_PER_EM = 1000;
var FSTYPE_RESTRICTED_LICENSE = 2;
var FONT_FLAG_FIXED_PITCH = 1;
var FONT_FLAG_SERIF = 2;
var FONT_FLAG_SYMBOLIC = 4;
var FONT_FLAG_ITALIC = 64;
var STEM_V_REGULAR = 80;
var STEM_V_BOLD = 160;
var BOLD_WEIGHT_THRESHOLD = 600;
var NOTDEF_GLYPH = 0;
var SUBSET_TAG_LENGTH = 6;
var ALPHABET_LENGTH = 26;
var UPPERCASE_A = 65;
var WOFF_SIGNATURES = ["wOFF", "wOF2"];
var readTag = (bytes) => decodeText(Uint8Array.of(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0), {
  encoding: "binary"
});
var subsetTag = (seed) => {
  const FNV_OFFSET = 2166136261;
  const FNV_PRIME = 16777619;
  let hash = FNV_OFFSET;
  for (let index = 0;index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), FNV_PRIME) >>> 0;
  }
  let tag = "";
  for (let index = 0;index < SUBSET_TAG_LENGTH; index += 1) {
    tag += String.fromCharCode(UPPERCASE_A + hash % ALPHABET_LENGTH);
    hash = Math.floor(hash / ALPHABET_LENGTH);
  }
  return tag;
};
var BASE_14_ROMAN = {
  helvetica: "Helvetica",
  times: "Times-Roman",
  courier: "Courier"
};
var BASE_14_BOLD = {
  helvetica: "Helvetica-Bold",
  times: "Times-Bold",
  courier: "Courier-Bold"
};
var BASE_14_ITALIC = {
  helvetica: "Helvetica-Oblique",
  times: "Times-Italic",
  courier: "Courier-Oblique"
};
var BASE_14_BOLD_ITALIC = {
  helvetica: "Helvetica-BoldOblique",
  times: "Times-BoldItalic",
  courier: "Courier-BoldOblique"
};
var GENERIC_TO_BASE_14 = {
  serif: "times",
  "sans-serif": "helvetica",
  monospace: "courier",
  cursive: "times",
  fantasy: "helvetica"
};
var base14Name = (face) => {
  const family = GENERIC_TO_BASE_14[face.generic];
  const bold = face.weight >= BOLD_WEIGHT_THRESHOLD;
  if (bold && face.italic) {
    return BASE_14_BOLD_ITALIC[family];
  }
  if (bold) {
    return BASE_14_BOLD[family];
  }
  return face.italic ? BASE_14_ITALIC[family] : BASE_14_ROMAN[family];
};
var WIN_ANSI_HIGH_RANGE = [
  [128, 8364],
  [130, 8218],
  [131, 402],
  [132, 8222],
  [133, 8230],
  [134, 8224],
  [135, 8225],
  [136, 710],
  [137, 8240],
  [138, 352],
  [139, 8249],
  [140, 338],
  [142, 381],
  [145, 8216],
  [146, 8217],
  [147, 8220],
  [148, 8221],
  [149, 8226],
  [150, 8211],
  [151, 8212],
  [152, 732],
  [153, 8482],
  [154, 353],
  [155, 8250],
  [156, 339],
  [158, 382],
  [159, 376]
];
var WIN_ANSI_QUESTION_MARK = 63;
var buildWinAnsiTable = () => {
  const table = new Map;
  const PRINTABLE_ASCII_START = 32;
  const PRINTABLE_ASCII_END = 126;
  const LATIN1_HIGH_START = 160;
  const LATIN1_HIGH_END = 255;
  for (let code = PRINTABLE_ASCII_START;code <= PRINTABLE_ASCII_END; code += 1) {
    table.set(code, code);
  }
  for (let code = LATIN1_HIGH_START;code <= LATIN1_HIGH_END; code += 1) {
    table.set(code, code);
  }
  for (const [byte, codePoint] of WIN_ANSI_HIGH_RANGE) {
    table.set(codePoint, byte);
  }
  return table;
};
var WIN_ANSI_BY_CODE_POINT = buildWinAnsiTable();
var utf16BeHexOf = (text) => bytesToHex(encodeUtf16BE(text)).toUpperCase();
var utf16BeHex = (codePoint) => utf16BeHexOf(String.fromCodePoint(codePoint));
var BFCHAR_BLOCK_SIZE = 100;
var toUnicodeCMap = (glyphToText) => {
  const entries = [...glyphToText.entries()].sort(([left], [right]) => left - right);
  let body = "";
  for (let start = 0;start < entries.length; start += BFCHAR_BLOCK_SIZE) {
    const block = entries.slice(start, start + BFCHAR_BLOCK_SIZE);
    body += `${String(block.length)} beginbfchar
`;
    for (const [glyphId, text] of block) {
      body += `<${utf16BeHex(glyphId)}> <${utf16BeHexOf(text)}>
`;
    }
    body += `endbfchar
`;
  }
  return `/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def
/CMapType 2 def
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
${body}endcmap
CMapName currentdict /CMap defineresource pop
end
end
`;
};
var widthsArray = (widths) => {
  const items = [];
  let runStart = null;
  let expected = 0;
  let run = [];
  const flush = () => {
    if (runStart !== null && run.length > 0) {
      items.push(pdfNumber(runStart), pdfNumberArray(run));
    }
  };
  for (const glyphId of [...widths.keys()].sort((left, right) => left - right)) {
    if (runStart === null || glyphId !== expected) {
      flush();
      runStart = glyphId;
      run = [];
    }
    run.push(widths.get(glyphId) ?? panic("width run lost a glyph"));
    expected = glyphId + 1;
  }
  flush();
  return pdfArray(items);
};
var asciiOnly = (value) => value.replace(/[^\x20-\x7e]/gu, "");
var fontDescriptor = ({
  font,
  face,
  fontName,
  fontFileKey,
  fontFileRef
}) => {
  const scale = TEXT_SPACE_UNITS_PER_EM / font.unitsPerEm;
  const italic = face.italic || font.italicAngle !== 0;
  const flags = FONT_FLAG_SYMBOLIC | (face.generic === "serif" ? FONT_FLAG_SERIF : 0) | (face.generic === "monospace" ? FONT_FLAG_FIXED_PITCH : 0) | (italic ? FONT_FLAG_ITALIC : 0);
  return pdfDict([
    ["Type", pdfName("FontDescriptor")],
    ["FontName", pdfName(fontName)],
    ["Flags", pdfNumber(flags)],
    ["FontBBox", pdfNumberArray(font.bbox.map((value) => value * scale))],
    ["ItalicAngle", pdfNumber(font.italicAngle)],
    ["Ascent", pdfNumber(font.ascender * scale)],
    ["Descent", pdfNumber(font.descender * scale)],
    ["CapHeight", pdfNumber(font.capHeight * scale)],
    [
      "StemV",
      pdfNumber(face.weight >= BOLD_WEIGHT_THRESHOLD ? STEM_V_BOLD : STEM_V_REGULAR)
    ],
    [fontFileKey, fontFileRef]
  ]);
};
var planFont = ({
  font,
  face,
  codePoints,
  shapedGlyphIds,
  textByShapedGlyphId
}) => {
  const sourceGlyphByCodePoint = new Map;
  const sourceGlyphIds = new Set([NOTDEF_GLYPH]);
  for (const codePoint of codePoints) {
    const glyphId = font.glyphIdFor(codePoint);
    sourceGlyphByCodePoint.set(codePoint, glyphId);
    sourceGlyphIds.add(glyphId);
  }
  for (const glyphId of shapedGlyphIds ?? []) {
    sourceGlyphIds.add(glyphId);
  }
  let glyphIdMap;
  let programBytes;
  if (font.isCff) {
    glyphIdMap = new Map([...sourceGlyphIds].map((glyphId) => [glyphId, glyphId]));
    programBytes = font.bytes;
  } else {
    const subset = subsetTrueType(font, sourceGlyphIds);
    if (subset.isErr()) {
      return Result.err(new PdfFontError({
        message: `subsetting failed: ${subset.error.message}`
      }));
    }
    glyphIdMap = subset.value.glyphIdMap;
    programBytes = subset.value.bytes;
  }
  const scale = TEXT_SPACE_UNITS_PER_EM / font.unitsPerEm;
  const glyphIdByCodePoint = new Map;
  const widthByGlyphId = new Map;
  const glyphToText = new Map;
  for (const sourceGlyphId of [...sourceGlyphIds].sort((left, right) => left - right)) {
    const targetGlyphId = glyphIdMap.get(sourceGlyphId);
    if (targetGlyphId === undefined) {
      return Result.err(new PdfFontError({
        message: `subset dropped glyph ${String(sourceGlyphId)}`
      }));
    }
    widthByGlyphId.set(targetGlyphId, Math.round(font.advanceWidthFor(sourceGlyphId) * scale));
  }
  for (const codePoint of [...sourceGlyphByCodePoint.keys()].sort((left, right) => left - right)) {
    const sourceGlyphId = sourceGlyphByCodePoint.get(codePoint) ?? NOTDEF_GLYPH;
    const targetGlyphId = glyphIdMap.get(sourceGlyphId) ?? NOTDEF_GLYPH;
    glyphIdByCodePoint.set(codePoint, targetGlyphId);
    if (!glyphToText.has(targetGlyphId)) {
      glyphToText.set(targetGlyphId, String.fromCodePoint(codePoint));
    }
  }
  for (const [sourceGlyphId, text] of textByShapedGlyphId ?? []) {
    const targetGlyphId = glyphIdMap.get(sourceGlyphId);
    if (targetGlyphId !== undefined && !glyphToText.has(targetGlyphId)) {
      glyphToText.set(targetGlyphId, text);
    }
  }
  const baseName = asciiOnly(font.postScriptName) || asciiOnly(face.family) || "Unknown";
  const fontName = `${subsetTag(`${baseName}:${[...sourceGlyphIds].sort((left, right) => left - right).join(",")}`)}+${baseName}`;
  return Result.ok({
    font,
    face,
    fontName,
    programBytes,
    glyphIdByCodePoint,
    widthByGlyphId,
    glyphToText,
    glyphIdMap
  });
};
var emitFont = (document, plan) => {
  const { font, face, fontName, programBytes } = plan;
  const fontFileRef = document.add(font.isCff ? pdfFlateStream([["Subtype", pdfName("OpenType")]], programBytes) : pdfFlateStream([["Length1", pdfNumber(programBytes.length)]], programBytes));
  const descriptorRef = document.add(fontDescriptor({
    font,
    face,
    fontName,
    fontFileKey: font.isCff ? "FontFile3" : "FontFile2",
    fontFileRef
  }));
  const toUnicodeRef = document.add(pdfFlateStream([], encodeUtf8(toUnicodeCMap(plan.glyphToText))));
  const descendantRef = document.add(pdfDict([
    ["Type", pdfName("Font")],
    ["Subtype", pdfName(font.isCff ? "CIDFontType0" : "CIDFontType2")],
    ["BaseFont", pdfName(fontName)],
    [
      "CIDSystemInfo",
      pdfDict([
        ["Registry", pdfAsciiString("Adobe")],
        ["Ordering", pdfAsciiString("Identity")],
        ["Supplement", pdfNumber(0)]
      ])
    ],
    ["FontDescriptor", descriptorRef],
    ["DW", pdfNumber(TEXT_SPACE_UNITS_PER_EM)],
    ["W", widthsArray(plan.widthByGlyphId)],
    ["CIDToGIDMap", font.isCff ? undefined : pdfName("Identity")]
  ]));
  return document.add(pdfDict([
    ["Type", pdfName("Font")],
    ["Subtype", pdfName("Type0")],
    ["BaseFont", pdfName(fontName)],
    ["Encoding", pdfName("Identity-H")],
    ["DescendantFonts", pdfArray([descendantRef])],
    ["ToUnicode", toUnicodeRef]
  ]));
};
var standardFont = (document, face) => document.add(pdfDict([
  ["Type", pdfName("Font")],
  ["Subtype", pdfName("Type1")],
  ["BaseFont", pdfName(base14Name(face))],
  ["Encoding", pdfName("WinAnsiEncoding")]
]));
var parseFace = (binaries) => {
  if (binaries.length === 0) {
    return {
      kind: "unusable",
      reason: "the font source supplied no bytes for this face"
    };
  }
  const fonts = [];
  let reason = "";
  for (const bytes of binaries) {
    let sfntBytes = bytes;
    if (WOFF_SIGNATURES.includes(readTag(bytes))) {
      const decoded = toSfntBytes(bytes);
      if (decoded.isErr()) {
        reason = `WOFF decoding failed: ${decoded.error.message}`;
        continue;
      }
      sfntBytes = decoded.value;
    }
    const parsed = parseSfnt(sfntBytes);
    if (parsed.isErr()) {
      reason = `font parsing failed: ${parsed.error.message}`;
      continue;
    }
    if ((parsed.value.fsType & FSTYPE_RESTRICTED_LICENSE) !== 0) {
      reason = "the face's fsType bits forbid embedding";
      continue;
    }
    fonts.push(parsed.value);
  }
  return fonts.length === 0 ? { kind: "unusable", reason } : { kind: "usable", fonts };
};
var FALLBACK_BINARY = 0;
var binaryIndexFor = (fonts, codePoint) => fonts.findIndex((font) => font.glyphIdFor(codePoint) !== NOTDEF_GLYPH);
var resolveCoverage = (fonts, codePoints) => {
  const codePointsByBinary = new Map;
  const uncovered = [];
  for (const codePoint of codePoints) {
    const found = binaryIndexFor(fonts, codePoint);
    if (found === -1) {
      uncovered.push(codePoint);
    }
    const binary = found === -1 ? FALLBACK_BINARY : found;
    const bucket = codePointsByBinary.get(binary) ?? [];
    bucket.push(codePoint);
    codePointsByBinary.set(binary, bucket);
  }
  return { codePointsByBinary, uncovered };
};
var segmentRun = (fonts, text) => {
  const segments = [];
  let open = null;
  let index = 0;
  for (const character of text) {
    const found = binaryIndexFor(fonts, character.codePointAt(0) ?? 0);
    const binaryIndex = found === -1 ? FALLBACK_BINARY : found;
    if (open === null || open.binaryIndex !== binaryIndex) {
      open = { binaryIndex, startIndex: index, text: character };
      segments.push(open);
    } else {
      open.text += character;
    }
    index += 1;
  }
  return segments;
};
var EMPTY_SHAPING = {
  glyphIdsByBinary: new Map,
  textByGlyphByBinary: new Map,
  placementsByRun: new Map
};
var runKeyOf = ({ text, direction, fontSizePx }) => `${direction}\x00${String(fontSizePx)}\x00${text}`;
var clusterText = (characters, glyphs, position) => {
  const glyph = glyphs[position];
  if (glyph === undefined) {
    return "";
  }
  const first = glyphs.find((other) => other.clusterIndex === glyph.clusterIndex);
  if (first !== glyph) {
    return "";
  }
  const starts = [...new Set(glyphs.map((other) => other.clusterIndex))].sort((left, right) => left - right);
  const next = starts.find((start) => start > glyph.clusterIndex) ?? characters.length;
  return characters.slice(glyph.clusterIndex, next).join("");
};
var shapeFace = (fonts, runs, shaper, weight) => {
  const glyphIdsByBinary = new Map;
  const textByGlyphByBinary = new Map;
  const placementsByRun = new Map;
  for (const run of runs) {
    const key = runKeyOf(run);
    if (placementsByRun.has(key)) {
      continue;
    }
    const placed = [];
    for (const segment of segmentRun(fonts, run.text)) {
      const font = fonts[segment.binaryIndex];
      if (font === undefined) {
        continue;
      }
      const shape = (text) => placeRun({
        shaper,
        font: font.bytes,
        text,
        fontSizePx: run.fontSizePx,
        direction: run.direction,
        weight
      });
      const glyphs = needsShaping(segment.text) ? shape(segment.text) : [...segment.text].flatMap((character, clusterIndex) => {
        if (isMirroredIn(character, run.direction)) {
          return shape(character).map(({ glyphId, xAdvancePx, xOffsetPx, yOffsetPx }) => ({
            glyphId,
            clusterIndex,
            xAdvancePx,
            xOffsetPx,
            yOffsetPx
          }));
        }
        const glyphId = font.glyphIdFor(character.codePointAt(0) ?? 0);
        return [
          {
            glyphId,
            clusterIndex,
            xAdvancePx: font.advanceWidthFor(glyphId) * run.fontSizePx / font.unitsPerEm,
            xOffsetPx: 0,
            yOffsetPx: 0
          }
        ];
      });
      placed.push({
        binaryIndex: segment.binaryIndex,
        startIndex: segment.startIndex,
        glyphs
      });
      const ids = glyphIdsByBinary.get(segment.binaryIndex) ?? new Set;
      const texts = textByGlyphByBinary.get(segment.binaryIndex) ?? new Map;
      const characters = [...segment.text];
      for (const [position, glyph] of glyphs.entries()) {
        ids.add(glyph.glyphId);
        const text = clusterText(characters, glyphs, position);
        if (text !== "" && !texts.has(glyph.glyphId)) {
          texts.set(glyph.glyphId, text);
        }
      }
      glyphIdsByBinary.set(segment.binaryIndex, ids);
      textByGlyphByBinary.set(segment.binaryIndex, texts);
    }
    placementsByRun.set(key, placed);
  }
  return { glyphIdsByBinary, textByGlyphByBinary, placementsByRun };
};
var prepareFonts = ({
  document,
  faces,
  usedCodePoints,
  shapedRuns,
  shaper = null,
  source
}) => {
  const byFontIndex = new Map;
  const fontRefByResourceIndex = new Map;
  const substitutions = [];
  const unencodable = [];
  let nextResourceIndex = 0;
  const claimResource = (ref) => {
    const resourceIndex = nextResourceIndex;
    nextResourceIndex += 1;
    fontRefByResourceIndex.set(resourceIndex, ref);
    return resourceIndex;
  };
  const reported = new Set;
  const report = (face, codePoints) => {
    for (const codePoint of codePoints) {
      const key = `${face.family}\x00${String(face.weight)}\x00${String(face.italic)}\x00${String(codePoint)}`;
      if (reported.has(key)) {
        continue;
      }
      reported.add(key);
      unencodable.push({
        codePoint,
        family: face.family,
        weight: face.weight,
        italic: face.italic
      });
    }
  };
  const substitute = (fontIndex, face, codePoints, reason) => {
    substitutions.push({
      family: face.family,
      weight: face.weight,
      italic: face.italic,
      reason
    });
    report(face, codePoints.filter((codePoint) => !WIN_ANSI_BY_CODE_POINT.has(codePoint)));
    byFontIndex.set(fontIndex, {
      kind: "standard",
      resourceIndex: claimResource(standardFont(document, face)),
      byteFor: (codePoint) => WIN_ANSI_BY_CODE_POINT.get(codePoint) ?? WIN_ANSI_QUESTION_MARK
    });
  };
  for (const [fontIndex, face] of faces.entries()) {
    const used = usedCodePoints.get(fontIndex);
    if (used === undefined || used.size === 0) {
      continue;
    }
    const codePoints = [...used].sort((left, right) => left - right);
    const binaries = face.embedded === undefined ? source.load(face) : [face.embedded.bytes];
    let parsed = parseFace(binaries);
    if (parsed.kind === "unusable") {
      const { embedded: _dropped, ...withoutEmbedded } = face;
      const canTryClassFallback = face.embedded !== undefined || face.family.trim().toLowerCase() !== face.generic;
      const fallbackParsed = canTryClassFallback ? parseFace(source.load({
        ...withoutEmbedded,
        family: face.generic,
        fallbacks: []
      })) : parsed;
      if (fallbackParsed.kind === "unusable") {
        substitute(fontIndex, face, codePoints, parsed.reason);
        continue;
      }
      substitutions.push({
        family: face.family,
        weight: face.weight,
        italic: face.italic,
        reason: parsed.reason
      });
      parsed = fallbackParsed;
    }
    const shaping = shaper === null ? EMPTY_SHAPING : shapeFace(parsed.fonts, shapedRuns?.get(fontIndex) ?? [], shaper, face.weight);
    const coverage = resolveCoverage(parsed.fonts, codePoints);
    const binaryIndices = [
      ...new Set([
        ...coverage.codePointsByBinary.keys(),
        ...shaping.glyphIdsByBinary.keys()
      ])
    ].sort((left, right) => left - right);
    const plans = [];
    let failure = null;
    for (const binaryIndex of binaryIndices) {
      const plan = planFont({
        font: parsed.fonts[binaryIndex] ?? panic(`face lost binary ${String(binaryIndex)}`),
        face,
        codePoints: coverage.codePointsByBinary.get(binaryIndex) ?? [],
        shapedGlyphIds: shaping.glyphIdsByBinary.get(binaryIndex),
        textByShapedGlyphId: shaping.textByGlyphByBinary.get(binaryIndex)
      });
      if (plan.isErr()) {
        failure = plan.error;
        break;
      }
      plans.push(plan.value);
    }
    if (failure !== null) {
      substitute(fontIndex, face, codePoints, failure.message);
      continue;
    }
    const glyphByCodePoint = new Map;
    const emitted = new Map;
    for (const [position, plan] of plans.entries()) {
      const resourceIndex = claimResource(emitFont(document, plan));
      emitted.set(binaryIndices[position] ?? FALLBACK_BINARY, {
        plan,
        resourceIndex
      });
      for (const [codePoint, glyphId] of plan.glyphIdByCodePoint) {
        glyphByCodePoint.set(codePoint, {
          resourceIndex,
          glyphId,
          widthUnits: plan.widthByGlyphId.get(glyphId) ?? panic(`no width for glyph ${String(glyphId)}`)
        });
      }
    }
    report(face, coverage.uncovered);
    byFontIndex.set(fontIndex, {
      kind: "embedded",
      glyphFor: (codePoint) => glyphByCodePoint.get(codePoint) ?? panic(`code point ${String(codePoint)} was painted but never collected`),
      placeShapedRun: (request) => {
        const segments = shaping.placementsByRun.get(runKeyOf(request));
        if (segments === undefined || segments.length === 0) {
          return null;
        }
        return segments.flatMap(({ binaryIndex, startIndex, glyphs }) => {
          const target = emitted.get(binaryIndex) ?? panic(`shaped run used binary ${String(binaryIndex)}, which was never emitted`);
          return glyphs.map(({ glyphId, clusterIndex, xAdvancePx, xOffsetPx, yOffsetPx }) => {
            const subsetGlyphId = target.plan.glyphIdMap.get(glyphId) ?? panic(`subset dropped shaped glyph ${String(glyphId)}`);
            return {
              resourceIndex: target.resourceIndex,
              glyphId: subsetGlyphId,
              widthUnits: target.plan.widthByGlyphId.get(subsetGlyphId) ?? panic(`no width for glyph ${String(subsetGlyphId)}`),
              clusterIndex: startIndex + clusterIndex,
              xAdvancePx,
              xOffsetPx,
              yOffsetPx
            };
          });
        });
      }
    });
  }
  const byCodeUnit = (left, right) => {
    if (left === right) {
      return 0;
    }
    return left < right ? -1 : 1;
  };
  unencodable.sort((left, right) => byCodeUnit(left.family, right.family) || left.weight - right.weight || Number(left.italic) - Number(right.italic) || left.codePoint - right.codePoint);
  return { byFontIndex, fontRefByResourceIndex, substitutions, unencodable };
};
export {
  prepareFonts
};
