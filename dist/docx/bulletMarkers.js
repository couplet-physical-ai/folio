// src/docx/bulletMarkers.ts
import {
  isOoxmlSymbolFont,
  lookupOoxmlSymbolUnicodeTwin
} from "../utils/ooxmlSymbol.js";
var bulletMarkerFontName = (formatting) => formatting?.fontFamily?.ascii ?? formatting?.fontFamily?.hAnsi;
var isTextFontCharacter = (charCode, fontName) => fontName !== undefined && (charCode >= 32 && charCode < 127 || charCode >= 160 && charCode < 256) && !isOoxmlSymbolFont(fontName);
var convertBulletToUnicode = (bulletChar, fontName) => {
  if (!bulletChar || bulletChar.trim() === "") {
    return "•";
  }
  const charCode = bulletChar.codePointAt(0);
  if (charCode === undefined) {
    return "•";
  }
  if (isTextFontCharacter(charCode, fontName)) {
    return bulletChar;
  }
  const mapped = lookupOoxmlSymbolUnicodeTwin(charCode);
  if (mapped !== undefined) {
    return mapped;
  }
  if (charCode >= 57344 && charCode <= 63743) {
    return "•";
  }
  if (charCode < 32 || charCode >= 127 && charCode < 160) {
    return "•";
  }
  return bulletChar;
};
var bulletTextFace = (bulletChar, fontName) => fontName !== undefined && !isOoxmlSymbolFont(fontName) && bulletChar !== "" && convertBulletToUnicode(bulletChar, fontName) === bulletChar ? fontName : undefined;
export {
  bulletMarkerFontName,
  bulletTextFace,
  convertBulletToUnicode
};
