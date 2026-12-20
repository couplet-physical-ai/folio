// src/layout-bridge/dom/noteStoryDom.ts
var isClosestNoteTarget = (value) => typeof value === "object" && value !== null && "closest" in value && typeof value.closest === "function";
var findNoteStoryForTarget = (target) => {
  if (!isClosestNoteTarget(target))
    return null;
  const noteTarget = target.closest("[data-note-kind][data-note-id]");
  const kind = noteTarget?.dataset["noteKind"];
  const rawNoteId = noteTarget?.dataset["noteId"] ?? "";
  if (!/^-?\d+$/u.test(rawNoteId))
    return null;
  const noteId = Number(rawNoteId);
  if (kind !== "footnote" && kind !== "endnote" || !Number.isSafeInteger(noteId))
    return null;
  return { kind, noteId };
};
export {
  findNoteStoryForTarget
};
