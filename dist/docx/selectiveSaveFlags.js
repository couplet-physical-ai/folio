// src/docx/selectiveSaveFlags.ts
var DEFAULT_SELECTIVE_SAVE_MAX_BYTES = 100 * 1024 * 1024;
function resolveSelectiveSaveFlags(flags) {
  return {
    selectiveSave: flags?.selectiveSave ?? true,
    selectiveSaveTripwire: flags?.selectiveSaveTripwire ?? false,
    selectiveSaveMaxBytes: flags?.selectiveSaveMaxBytes ?? DEFAULT_SELECTIVE_SAVE_MAX_BYTES
  };
}
export {
  DEFAULT_SELECTIVE_SAVE_MAX_BYTES,
  resolveSelectiveSaveFlags
};
