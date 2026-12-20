// src/docx/noteReferenceMark.ts
import { cloneParagraphWithPropertySource } from "./paragraphPropertySource.js";
import { visitDocxParagraphs, visitParagraphRuns } from "./paragraphTraversal.js";
var noteReferenceMarkRun = (kind) => ({
  type: "run",
  formatting: {
    styleId: kind === "footnote" ? "FootnoteReference" : "EndnoteReference"
  },
  content: [{ type: "noteMarker", kind }]
});
var hasNoteReferenceMark = (kind, content) => {
  let found = false;
  visitDocxParagraphs({ documentBody: { content: [...content] } }, (paragraph) => {
    visitParagraphRuns(paragraph, (run) => {
      if (run.content.some((child) => child.type === "noteMarker" && child.kind === kind)) {
        found = true;
      }
    });
  });
  return found;
};
var withNoteReferenceMark = (kind, content) => {
  if (hasNoteReferenceMark(kind, content)) {
    return [...content];
  }
  const index = content.findIndex((block) => block.type === "paragraph");
  const mark = noteReferenceMarkRun(kind);
  if (index === -1) {
    return [{ type: "paragraph", content: [mark] }, ...content];
  }
  return content.map((block, position) => position === index && block.type === "paragraph" ? cloneParagraphWithPropertySource(block, {
    content: [mark, ...block.content]
  }) : block);
};
function createNote(kind, id, content) {
  return kind === "footnote" ? { type: "footnote", id, content: withNoteReferenceMark(kind, content) } : { type: "endnote", id, content: withNoteReferenceMark(kind, content) };
}
export {
  createNote,
  hasNoteReferenceMark,
  noteReferenceMarkRun,
  withNoteReferenceMark
};
