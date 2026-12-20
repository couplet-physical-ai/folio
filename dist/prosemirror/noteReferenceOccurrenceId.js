// src/prosemirror/noteReferenceOccurrenceId.ts
var isNoteReferenceOccurrenceId = (value) => typeof value === "string" && value.trim().length > 0;
export {
  isNoteReferenceOccurrenceId
};
