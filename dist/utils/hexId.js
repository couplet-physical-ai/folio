// src/utils/hexId.ts
var MAX_HEX_ID_EXCLUSIVE = 2147483647;
var HEX_ID_PATTERN = /^[0-9A-Fa-f]{8}$/u;
var isValidHexId = (value) => typeof value === "string" && HEX_ID_PATTERN.test(value);
var generateHexId = () => (Math.floor(Math.random() * (MAX_HEX_ID_EXCLUSIVE - 1)) + 1).toString(16).toUpperCase().padStart(8, "0");
var deterministicHexId = (seed) => {
  let hash = 2166136261;
  for (const character of seed) {
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16777619) >>> 0;
  }
  const value = hash % MAX_HEX_ID_EXCLUSIVE;
  return (value === 0 ? 1 : value).toString(16).toUpperCase().padStart(8, "0");
};
export {
  HEX_ID_PATTERN,
  MAX_HEX_ID_EXCLUSIVE,
  deterministicHexId,
  generateHexId,
  isValidHexId
};
