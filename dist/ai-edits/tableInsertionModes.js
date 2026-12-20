// src/ai-edits/tableInsertionModes.ts
var TABLE_INSERTION_MODES = Object.freeze({
  insertTable: Object.freeze(["direct", "tracked-changes"]),
  insertSignatureTable: Object.freeze(["direct", "suggested"])
});
var supportsTableInsertionMode = (type, mode) => TABLE_INSERTION_MODES[type].some((supported) => supported === mode);
export {
  TABLE_INSERTION_MODES,
  supportsTableInsertionMode
};
