// src/layout-bridge/convert/flowConversionShared.ts
var ALT_CHUNK_CONTENT = {
  text: "text",
  markerOnly: "markerOnly"
};
function twipsToPixels(twips) {
  return twips / 1440 * 96;
}
var blockIdCounter = 0;
var preferredBlockIds = [];
var preferredAt = 0;
var handedOut;
function nextBlockId() {
  const id = preferredAt < preferredBlockIds.length ? preferredBlockIds[preferredAt++] ?? `block-${++blockIdCounter}` : `block-${++blockIdCounter}`;
  handedOut?.push(id);
  return id;
}
function resetBlockIdCounter(freshFrom = 0) {
  blockIdCounter = freshFrom;
  preferredBlockIds = [];
  preferredAt = 0;
  handedOut = undefined;
}
function freshBlockIdsFrom() {
  return blockIdCounter;
}
function preferBlockIds(ids) {
  preferredBlockIds = ids;
  preferredAt = 0;
  handedOut = [];
}
function takeHandedOutBlockIds() {
  const ids = handedOut ?? [];
  preferredBlockIds = [];
  preferredAt = 0;
  handedOut = undefined;
  return ids;
}
export {
  ALT_CHUNK_CONTENT,
  freshBlockIdsFrom,
  nextBlockId,
  preferBlockIds,
  resetBlockIdCounter,
  takeHandedOutBlockIds,
  twipsToPixels
};
