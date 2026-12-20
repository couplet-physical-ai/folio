// src/shaping/placeRun.ts
import { hasComplexScript, hasRightToLeft } from "../utils/scriptSegments.js";
import {
  SHAPING_DIRECTION
} from "./shaper.js";
var needsShaping = (text) => hasComplexScript(text);
var MIRRORED_CHARACTER = /\p{Bidi_Mirrored}/u;
var isMirroredIn = (text, direction) => direction === SHAPING_DIRECTION.rightToLeft && MIRRORED_CHARACTER.test(text);
var directionOf = (text) => hasRightToLeft(text) ? SHAPING_DIRECTION.rightToLeft : SHAPING_DIRECTION.leftToRight;
var codePointIndexByByteOffset = (text) => {
  const byOffset = new Map;
  let offset = 0;
  let index = 0;
  for (const character of text) {
    byOffset.set(offset, index);
    const codePoint = character.codePointAt(0);
    offset += utf8Length(codePoint);
    index += 1;
  }
  return byOffset;
};
var UTF8_TWO_BYTE_MINIMUM = 128;
var UTF8_THREE_BYTE_MINIMUM = 2048;
var UTF8_FOUR_BYTE_MINIMUM = 65536;
var utf8Length = (codePoint) => {
  if (codePoint < UTF8_TWO_BYTE_MINIMUM) {
    return 1;
  }
  if (codePoint < UTF8_THREE_BYTE_MINIMUM) {
    return 2;
  }
  return codePoint < UTF8_FOUR_BYTE_MINIMUM ? 3 : 4;
};
var placeRun = ({
  shaper,
  font,
  text,
  fontSizePx,
  direction,
  weight
}) => {
  const shaped = shaper.shapeRun({
    font,
    text,
    direction: direction ?? directionOf(text),
    ...weight === undefined ? {} : { weight }
  });
  if (shaped.unitsPerEm <= 0) {
    return [];
  }
  const scale = fontSizePx / shaped.unitsPerEm;
  const indexByOffset = codePointIndexByByteOffset(text);
  return shaped.glyphs.map(({ glyphId, cluster, xAdvance, xOffset, yOffset }) => ({
    glyphId,
    clusterIndex: indexByOffset.get(cluster) ?? 0,
    xAdvancePx: xAdvance * scale,
    xOffsetPx: xOffset * scale,
    yOffsetPx: yOffset * scale
  }));
};
var advancesPerCodePointPx = (glyphs, codePointCount) => {
  const advances = Array.from({ length: codePointCount }, () => 0);
  for (const { clusterIndex, xAdvancePx } of glyphs) {
    const at = Math.min(clusterIndex, codePointCount - 1);
    if (at < 0) {
      continue;
    }
    advances[at] = (advances[at] ?? 0) + xAdvancePx;
  }
  return advances;
};
export {
  advancesPerCodePointPx,
  directionOf,
  isMirroredIn,
  needsShaping,
  placeRun
};
