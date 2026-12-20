// src/layout-engine/measure/smallCapsCasing.ts
var SMALL_CAPS_SCALE = 0.8;
var WHITESPACE_PATTERN = /\s/u;
function isSmallCapsLetter(char) {
  return char.toLocaleUpperCase() !== char;
}
function smallCapsMask(text) {
  const mask = [];
  let previous = false;
  for (const char of text) {
    const small = WHITESPACE_PATTERN.test(char) ? previous : isSmallCapsLetter(char);
    mask.push(small);
    previous = small;
  }
  return mask;
}
function smallCapsSegments(text) {
  const mask = smallCapsMask(text);
  const segments = [];
  let current = "";
  let currentSmall;
  let index = 0;
  for (const char of text) {
    const small = mask[index] ?? false;
    if (currentSmall !== undefined && small !== currentSmall) {
      segments.push({ text: current, small: currentSmall });
      current = "";
    }
    current += small ? char.toLocaleUpperCase() : char;
    currentSmall = small;
    index += 1;
  }
  if (current) {
    segments.push({ text: current, small: currentSmall ?? false });
  }
  return segments;
}
export {
  SMALL_CAPS_SCALE,
  isSmallCapsLetter,
  smallCapsMask,
  smallCapsSegments
};
