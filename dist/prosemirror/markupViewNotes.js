// src/prosemirror/markupViewNotes.ts
import {
  findStoryBody,
  resolvedMarkupDocumentView
} from "@stll/docx-core/ops";
import { markupViewResolutionMode } from "./markupViewProjection.js";
var resolvedNotes = new WeakMap;
var resolvedNote = (note, decision, { styles, theme, numbering }) => {
  const byDecision = resolvedNotes.get(note) ?? new Map;
  const cached = byDecision.get(decision);
  if (cached !== undefined && cached.styles === styles && cached.theme === theme && cached.numbering === numbering)
    return cached.note;
  const source = {
    package: {
      document: { content: [] },
      ...note.type === "footnote" ? { footnotes: [note] } : { endnotes: [note] },
      ...styles !== undefined && { styles },
      ...theme !== undefined && { theme },
      ...numbering !== undefined && { numbering }
    }
  };
  const view = resolvedMarkupDocumentView(source, decision);
  const body = findStoryBody(view.document, { kind: note.type, id: note.id });
  const resolved = body === undefined || body.content === note.content ? note : { ...note, content: body.content };
  byDecision.set(decision, {
    ...styles !== undefined && { styles },
    ...theme !== undefined && { theme },
    ...numbering !== undefined && { numbering },
    note: resolved
  });
  resolvedNotes.set(note, byDecision);
  return resolved;
};
var markupViewNotes = (notes, view, _state, document) => {
  const decision = markupViewResolutionMode(view);
  if (!notes || !decision || !document)
    return notes;
  let changed = false;
  const shown = notes.map((note) => {
    const resolved = resolvedNote(note, decision, document.package);
    changed ||= resolved !== note;
    return resolved;
  });
  return changed ? shown : notes;
};
export {
  markupViewNotes
};
