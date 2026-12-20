// src/utils/noteReferenceLabels.ts
var noteReferenceToken = (kind, displayNumber) => kind === "endnote" ? `e${displayNumber}` : String(displayNumber);
var noteReferenceMarker = (kind, displayNumber) => `[^${noteReferenceToken(kind, displayNumber)}]`;
var isNoteReferenceMarker = (text) => /^\[\^e?[1-9]\d*\]$/u.test(text);
var createNoteReferenceNumbering = () => {
  const numbers = new Map;
  const counts = { footnote: 0, endnote: 0 };
  return {
    next: (kind, noteId) => {
      const key = `${kind}:${String(noteId)}`;
      const existing = numbers.get(key);
      if (existing !== undefined) {
        return { displayNumber: existing, first: false };
      }
      counts[kind] += 1;
      numbers.set(key, counts[kind]);
      return { displayNumber: counts[kind], first: true };
    }
  };
};
export {
  createNoteReferenceNumbering,
  isNoteReferenceMarker,
  noteReferenceMarker,
  noteReferenceToken
};
