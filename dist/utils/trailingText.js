// src/utils/trailingText.ts
var WHITESPACE = /\s/u;
var isWhitespaceUnit = (text, index) => WHITESPACE.test(text.charAt(index));
function trailingSpaceStart(text) {
  let start = text.length;
  while (start > 0 && text.charCodeAt(start - 1) === 32) {
    start--;
  }
  return start;
}
function splitTrailingToken(text) {
  let tokenEnd = text.length;
  while (tokenEnd > 0 && isWhitespaceUnit(text, tokenEnd - 1)) {
    tokenEnd--;
  }
  if (tokenEnd === 0) {
    return;
  }
  let tokenStart = tokenEnd;
  while (tokenStart > 0 && !isWhitespaceUnit(text, tokenStart - 1)) {
    tokenStart--;
  }
  return {
    token: text.slice(tokenStart, tokenEnd),
    separator: text.slice(tokenEnd)
  };
}
export {
  splitTrailingToken,
  trailingSpaceStart
};
