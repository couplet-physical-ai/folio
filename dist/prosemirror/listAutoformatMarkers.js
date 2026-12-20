// src/prosemirror/listAutoformatMarkers.ts
var LIST_MARKER_PATTERN = /^(?:[-*]|\d{1,3}[.)]|[A-Za-z]+[.)]) $/u;
var BULLET_PATTERN = /^[-*] $/u;
var NUMBER_PATTERN = /^(?<value>\d{1,3})(?<punctuation>[.)]) $/u;
var LETTERS_PATTERN = /^(?<letters>[a-z]+|[A-Z]+)(?<punctuation>[.)]) $/u;
var MAX_ROMAN_MARKER = 50;
var ROMAN_VALUES = [
  ["m", 1000],
  ["cm", 900],
  ["d", 500],
  ["cd", 400],
  ["c", 100],
  ["xc", 90],
  ["l", 50],
  ["xl", 40],
  ["x", 10],
  ["ix", 9],
  ["v", 5],
  ["iv", 4],
  ["i", 1]
];
var toRoman = (value) => {
  let remaining = value;
  let roman = "";
  for (const [digits, digitValue] of ROMAN_VALUES) {
    while (remaining >= digitValue) {
      roman += digits;
      remaining -= digitValue;
    }
  }
  return roman;
};
var ROMAN_DIGIT_VALUES = {
  i: 1,
  v: 5,
  x: 10,
  l: 50,
  c: 100,
  d: 500,
  m: 1000
};
var romanValue = (letters) => {
  const lower = letters.toLowerCase();
  let total = 0;
  for (let index = 0;index < lower.length; index += 1) {
    const value = ROMAN_DIGIT_VALUES[lower.charAt(index)];
    if (value === undefined) {
      return;
    }
    const next = ROMAN_DIGIT_VALUES[lower.charAt(index + 1)] ?? 0;
    total += value < next ? -value : value;
  }
  return total > 0 && toRoman(total) === lower ? total : undefined;
};
var numbered = (numFmt, punctuation, start) => ({
  kind: "numbered",
  format: { numFmt, lvlText: `%1${punctuation}` },
  start
});
var letterFormat = (letters) => letters === letters.toUpperCase() ? "upperLetter" : "lowerLetter";
var romanFormat = (letters) => letters === letters.toUpperCase() ? "upperRoman" : "lowerRoman";
var listRequestsForMarker = (text) => {
  if (BULLET_PATTERN.test(text)) {
    return [{ kind: "bullet" }];
  }
  const number = NUMBER_PATTERN.exec(text)?.groups;
  if (number) {
    const value = Number.parseInt(number["value"] ?? "", 10);
    return value >= 1 ? [numbered("decimal", number["punctuation"] ?? ".", value)] : null;
  }
  const lettered = LETTERS_PATTERN.exec(text)?.groups;
  if (!lettered) {
    return null;
  }
  const letters = lettered["letters"] ?? "";
  const punctuation = lettered["punctuation"] ?? ".";
  const roman = romanValue(letters);
  const asRoman = roman !== undefined && roman <= MAX_ROMAN_MARKER ? numbered(romanFormat(letters), punctuation, roman) : undefined;
  if (letters.length > 1) {
    return asRoman ? [asRoman] : null;
  }
  const asLetter = numbered(letterFormat(letters), punctuation, letters.toLowerCase().charCodeAt(0) - 97 + 1);
  if (!asRoman) {
    return [asLetter];
  }
  return roman === 1 ? [asRoman, asLetter] : [asLetter, asRoman];
};
export {
  LIST_MARKER_PATTERN,
  listRequestsForMarker
};
