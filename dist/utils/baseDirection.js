// src/utils/baseDirection.ts
var RTL_STRONG_LETTER = /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}]/u;
var LETTER = /\p{L}/u;
var RLM = 8207;
var ALM = 1564;
var LRM = 8206;
function detectBaseDirection(text) {
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === RLM || cp === ALM) {
      return "rtl";
    }
    if (cp === LRM) {
      return "ltr";
    }
    if (LETTER.test(ch)) {
      return RTL_STRONG_LETTER.test(ch) ? "rtl" : "ltr";
    }
  }
  return null;
}
export {
  RTL_STRONG_LETTER,
  detectBaseDirection
};
