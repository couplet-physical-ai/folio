// src/fonts/embeddedFonts.ts
import { parseFontTable } from "../docx/fontTableParser.js";
import { parseRelationships, resolveRelativePath } from "../docx/relsParser.js";
import { unzipDocx } from "../docx/unzip.js";
import { generateHexId } from "../utils/hexId.js";
import { deobfuscateFont, isValidFontKey } from "./fontDeobfuscation.js";
import {
  readSfntDirectory,
  readSfntVersion,
  SFNT_TABLE,
  SFNT_VERSION
} from "./sfnt/tables.js";
var SCOPED_FAMILY_PREFIX = "folio-embedded";
function scopeEmbeddedFontFamily(docNonce, originalFamily) {
  return `${SCOPED_FAMILY_PREFIX}-${docNonce}-${originalFamily}`;
}
var EMBED_KINDS = [
  { ref: "embedRegular", weight: 400, style: "normal" },
  { ref: "embedBold", weight: 700, style: "normal" },
  { ref: "embedItalic", weight: 400, style: "italic" },
  { ref: "embedBoldItalic", weight: 700, style: "italic" }
];
var FONTTABLE_RELS_BASE_PATH = "word/_rels/fontTable.xml.rels";
var FONTTABLE_RELS_PATH = "word/_rels/fonttable.xml.rels";
function normalizePackagePath(path) {
  return path.replace(/^\/+/u, "").toLowerCase();
}
function lookupFontData(resolvedPath, fonts) {
  const wanted = normalizePackagePath(resolvedPath);
  for (const [path, data] of fonts) {
    if (normalizePackagePath(path) === wanted) {
      return data;
    }
  }
  return;
}
var BOLD_WEIGHT_CLASS = 600;
var FS_SELECTION_BOLD = 1 << 5;
var MAC_STYLE_BOLD = 1 << 0;
var OS2_US_WEIGHT_CLASS = 4;
var OS2_FS_SELECTION = 62;
var HEAD_MAC_STYLE = 44;
var UINT16_SIZE = 2;
var SFNT_FACE_VERSIONS = new Set([
  SFNT_VERSION.trueType,
  SFNT_VERSION.trueMac,
  SFNT_VERSION.openTypeCff
]);
function readsAsBoldFace(bytes) {
  const version = readSfntVersion(bytes);
  if (version === undefined || !SFNT_FACE_VERSIONS.has(version)) {
    return;
  }
  const directory = readSfntDirectory(bytes);
  if (directory.isErr()) {
    return;
  }
  const { view, tables } = directory.value;
  let read = false;
  const os2 = tables.get(SFNT_TABLE.os2);
  if (os2 !== undefined && os2.length >= OS2_FS_SELECTION + UINT16_SIZE) {
    read = true;
    if (view.getUint16(os2.offset + OS2_US_WEIGHT_CLASS) >= BOLD_WEIGHT_CLASS || (view.getUint16(os2.offset + OS2_FS_SELECTION) & FS_SELECTION_BOLD) !== 0) {
      return true;
    }
  }
  const head = tables.get(SFNT_TABLE.head);
  if (head !== undefined && head.length >= HEAD_MAC_STYLE + UINT16_SIZE) {
    read = true;
    if ((view.getUint16(head.offset + HEAD_MAC_STYLE) & MAC_STYLE_BOLD) !== 0) {
      return true;
    }
  }
  return read ? false : undefined;
}
function resolveFace(originalFamily, ref, kind, fonts, rels, docNonce) {
  const target = rels.get(ref.id)?.target;
  if (!target) {
    return null;
  }
  const resolvedPath = resolveRelativePath(FONTTABLE_RELS_BASE_PATH, target);
  const raw = lookupFontData(resolvedPath, fonts);
  if (!raw) {
    return null;
  }
  const bytes = new Uint8Array(raw);
  const data = ref.fontKey && isValidFontKey(ref.fontKey) ? deobfuscateFont(bytes, ref.fontKey) : bytes;
  return {
    family: scopeEmbeddedFontFamily(docNonce, originalFamily),
    originalFamily,
    style: kind.style,
    weight: kind.weight,
    bytes: data,
    subsetted: ref.subsetted ?? false
  };
}
function getEmbeddedFontFaces(parts, docNonce = generateHexId()) {
  const entries = parseFontTable(parts.fontTableXml)?.fonts ?? [];
  if (entries.length === 0) {
    return [];
  }
  if (!parts.fontTableRelsXml || parts.fonts.size === 0) {
    return [];
  }
  const rels = parseRelationships(parts.fontTableRelsXml);
  const faces = [];
  for (const entry of entries) {
    const regularStyles = new Set;
    for (const kind of EMBED_KINDS) {
      const ref = entry[kind.ref];
      if (!ref) {
        continue;
      }
      const face = resolveFace(entry.name, ref, kind, parts.fonts, rels, docNonce);
      if (!face) {
        continue;
      }
      if (face.weight === 700 && readsAsBoldFace(face.bytes) === false) {
        if (regularStyles.has(face.style)) {
          continue;
        }
        face.weight = 400;
      }
      if (face.weight === 400) {
        regularStyles.add(face.style);
      }
      faces.push(face);
    }
  }
  return faces;
}
function buildEmbeddedFontFamilyMap(faces) {
  const map = new Map;
  for (const face of faces) {
    map.set(face.originalFamily, face.family);
  }
  return map;
}
function findFontTableRels(allXml) {
  for (const [path, xml] of allXml) {
    if (normalizePackagePath(path) === FONTTABLE_RELS_PATH) {
      return xml;
    }
  }
  return;
}
async function extractEmbeddedFonts(buffer, docNonce = generateHexId()) {
  const raw = await unzipDocx(buffer, {}, { verifyUnreadEntries: false });
  return getEmbeddedFontFaces({
    fontTableXml: raw.fontTableXml,
    fontTableRelsXml: findFontTableRels(raw.allXml),
    fonts: raw.fonts
  }, docNonce);
}
export {
  buildEmbeddedFontFamilyMap,
  extractEmbeddedFonts,
  getEmbeddedFontFaces,
  scopeEmbeddedFontFamily
};
