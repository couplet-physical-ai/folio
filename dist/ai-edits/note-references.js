// src/ai-edits/note-references.ts
import {
  createNoteReferenceNumbering,
  noteReferenceMarker
} from "../utils/noteReferenceLabels.js";
var NOTE_REFERENCE_MARK = "footnoteRef";
var DELETION_MARK = "deletion";
var HIDDEN_MARK = "hidden";
var noteReferenceOf = (node) => {
  if (!node.isText) {
    return null;
  }
  const mark = node.marks.find((candidate) => candidate.type.name === NOTE_REFERENCE_MARK);
  if (!mark) {
    return null;
  }
  return {
    noteType: mark.attrs["noteType"] === "endnote" ? "endnote" : "footnote",
    noteId: String(mark.attrs["id"])
  };
};
var labelKey = ({ noteType, noteId }) => `${noteType}:${noteId}`;
var isOmittedFromCleanView = (node) => node.marks.some((mark) => mark.type.name === DELETION_MARK || mark.type.name === HIDDEN_MARK);
var createNoteReferenceLabeler = () => {
  const labels = new Map;
  const numbering = createNoteReferenceNumbering();
  return {
    labelOf: (reference) => labels.get(labelKey(reference)),
    numberBlock: (block) => {
      block.descendants((node) => {
        const reference = noteReferenceOf(node);
        if (reference === null || isOmittedFromCleanView(node)) {
          return true;
        }
        const { displayNumber, first } = numbering.next(reference.noteType, reference.noteId);
        if (first) {
          labels.set(labelKey(reference), noteReferenceMarker(reference.noteType, displayNumber));
        }
        return true;
      });
    }
  };
};
var readerTextOf = (node, labels) => {
  const reference = noteReferenceOf(node);
  if (reference === null) {
    return node.text ?? "";
  }
  return labels.labelOf(reference) ?? (reference.noteType === "endnote" ? UNNUMBERED_ENDNOTE_MARKER : UNNUMBERED_FOOTNOTE_MARKER);
};
var UNNUMBERED_FOOTNOTE_MARKER = "[^?]";
var UNNUMBERED_ENDNOTE_MARKER = "[^e?]";
var noteReferenceSpansWithin = ({ structuralBoundaries }, start, end) => structuralBoundaries.flatMap((boundary) => boundary.type === "noteReference" && boundary.offset >= start && boundary.offset + boundary.length <= end ? [{ offset: boundary.offset - start, length: boundary.length }] : []);
var cutsIntoNoteReference = ({ structuralBoundaries }, start, end) => structuralBoundaries.some((boundary) => boundary.type === "noteReference" && [start, end].some((offset) => offset > boundary.offset && offset < boundary.offset + boundary.length));
var endsWithNoteReference = ({ structuralBoundaries }, start, end) => structuralBoundaries.some((boundary) => boundary.type === "noteReference" && boundary.offset >= start && boundary.offset + boundary.length === end);
var comparisonEditsNoteReferences = false;
var withComparisonNoteReferenceEdits = (apply) => {
  const previous = comparisonEditsNoteReferences;
  comparisonEditsNoteReferences = true;
  try {
    return apply();
  } finally {
    comparisonEditsNoteReferences = previous;
  }
};
var noteReferenceEditsAllowed = () => comparisonEditsNoteReferences;
var comparisonApplying = () => comparisonEditsNoteReferences;
var NOTE_MARKER_PATTERN = /\[\^e?[1-9]\d*\]/gu;
var markerCount = (text) => text.match(NOTE_MARKER_PATTERN)?.length ?? 0;
var segmentsAroundNoteReferences = (source, replacement, spans) => {
  const segments = { source: [], replacement: [] };
  let sourceCursor = 0;
  let replacementCursor = 0;
  for (const { offset, length } of spans) {
    const marker = source.slice(offset, offset + length);
    const at = replacement.indexOf(marker, replacementCursor);
    if (at === -1) {
      return null;
    }
    segments.source.push({
      offset: sourceCursor,
      text: source.slice(sourceCursor, offset)
    });
    segments.replacement.push(replacement.slice(replacementCursor, at));
    sourceCursor = offset + length;
    replacementCursor = at + marker.length;
  }
  segments.source.push({
    offset: sourceCursor,
    text: source.slice(sourceCursor)
  });
  segments.replacement.push(replacement.slice(replacementCursor));
  for (const [index, piece] of segments.replacement.entries()) {
    if (markerCount(piece) > markerCount(segments.source[index]?.text ?? "")) {
      return null;
    }
  }
  const sourceProse = segments.source.map(({ text }) => text).join("");
  const replacementProse = segments.replacement.join("");
  if (markerCount(replacementProse) > markerCount(sourceProse)) {
    return null;
  }
  return segments;
};
var planChangesAroundNoteReferences = (source, replacement, spans, planChanges) => {
  const segments = segmentsAroundNoteReferences(source, replacement, spans);
  if (segments === null) {
    return null;
  }
  return segments.source.flatMap(({ offset, text }, index) => planChanges(text, segments.replacement[index] ?? "").map((change) => ({
    start: change.start + offset,
    end: change.end + offset,
    text: change.text
  })));
};
export {
  comparisonApplying,
  createNoteReferenceLabeler,
  cutsIntoNoteReference,
  endsWithNoteReference,
  noteReferenceEditsAllowed,
  noteReferenceOf,
  noteReferenceSpansWithin,
  planChangesAroundNoteReferences,
  readerTextOf,
  segmentsAroundNoteReferences,
  withComparisonNoteReferenceEdits
};
