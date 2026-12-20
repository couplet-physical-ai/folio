// src/prosemirror/noteReferenceOccurrences.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { isHistoryTransaction } from "prosemirror-history";
import { Fragment, Mark, Slice } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import { readFootnoteRefMarkAttrs } from "./attrs/index.js";
var NoteReferenceEditRefusalBase = TaggedError("NoteReferenceEditRefusal");

class NoteReferenceEditRefusal extends NoteReferenceEditRefusalBase {
}
var NoteReferenceReplayDefectBase = TaggedError("NoteReferenceReplayDefect");

class NoteReferenceReplayDefect extends NoteReferenceReplayDefectBase {
}
var NOTE_OCCURRENCE_REPLAY_META = "noteReferenceOccurrenceReplay";
var markNoteReferenceReplay = (transaction) => {
  transaction.setMeta(NOTE_OCCURRENCE_REPLAY_META, true);
};
var NOTE_OCCURRENCE_REPORT_META = "noteReferenceOccurrenceReport";
var noteReferenceTransactionIssue = (transaction) => {
  const issue = transaction.getMeta(NOTE_OCCURRENCE_REPORT_META);
  return issue instanceof NoteReferenceEditRefusal || issue instanceof NoteReferenceReplayDefect ? issue : undefined;
};
var mintNoteReferenceOccurrenceId = () => crypto.randomUUID();
var readOccurrences = (paragraph) => {
  const referenceType = paragraph.type.schema.marks["footnoteRef"];
  if (!referenceType || !paragraph.rangeHasMark(0, paragraph.content.size, referenceType))
    return Result.ok([]);
  const occurrences = [];
  const seen = new Set;
  let previous;
  let issue;
  paragraph.forEach((node, from) => {
    if (issue !== undefined)
      return;
    const reference = node.marks.find((mark) => mark.type.name === "footnoteRef");
    if (!reference) {
      previous = undefined;
      return;
    }
    const attrs = readFootnoteRefMarkAttrs(reference);
    if (!attrs.ok || !node.isText) {
      issue = "Note references require attributed text occurrences.";
      return;
    }
    const id = attrs.value.occurrenceId;
    if (previous?.id === id) {
      if (!Mark.sameSet(previous.node.marks, node.marks)) {
        issue = "A note reference cannot have different formatting or revision owners within one occurrence.";
        return;
      }
      previous.text += node.text ?? "";
      previous.to = from + node.nodeSize;
      return;
    }
    if (seen.has(id)) {
      issue = "A note-reference occurrence must remain contiguous.";
      return;
    }
    seen.add(id);
    previous = {
      id,
      node,
      text: node.text ?? "",
      from,
      to: from + node.nodeSize
    };
    occurrences.push(previous);
  });
  for (const occurrence of occurrences) {
    const reference = occurrence.node.marks.find((mark) => mark.type.name === "footnoteRef");
    if (!reference)
      return panic("Missing note-reference mark in an occurrence.");
    const attrs = readFootnoteRefMarkAttrs(reference);
    if (!attrs.ok)
      return panic("Invalid attributed note-reference occurrence.");
    if (occurrence.text !== String(attrs.value.id))
      issue ??= "Edit the whole note reference; its rendered label is indivisible.";
  }
  return issue === undefined ? Result.ok(occurrences) : Result.err(new NoteReferenceEditRefusal({ message: issue }));
};
var coalesceNoteReferenceOccurrences = (paragraph) => {
  if (saveOccurrenceValidator?.cachedIds(paragraph)?.length === 0)
    return paragraph;
  const referenceType = paragraph.type.schema.marks["footnoteRef"];
  if (!referenceType || !paragraph.rangeHasMark(0, paragraph.content.size, referenceType))
    return paragraph;
  const result = readOccurrences(paragraph);
  if (result.isErr())
    return panic(result.error.message);
  if (result.value.every(({ node, from, to }) => node.nodeSize === to - from))
    return paragraph;
  const byStart = new Map(result.value.map((occurrence) => [occurrence.from, occurrence]));
  const nodes = [];
  let through = -1;
  paragraph.forEach((node, from) => {
    if (from < through)
      return;
    const occurrence = byStart.get(from);
    if (occurrence) {
      nodes.push(node.type.schema.text(occurrence.text, node.marks));
      through = occurrence.to;
    } else
      nodes.push(node);
  });
  return paragraph.copy(Fragment.fromArray(nodes));
};
var createOccurrenceValidator = () => {
  const cache = new WeakMap;
  const validate = (node) => {
    const cached = cache.get(node);
    if (cached)
      return cached;
    const ids = new Set;
    const include = (id) => {
      if (ids.has(id))
        return new NoteReferenceEditRefusal({
          message: "Separate note references require distinct occurrence identities."
        });
      ids.add(id);
      return;
    };
    if (node.inlineContent) {
      const own = readOccurrences(node);
      if (own.isErr())
        return Result.err(own.error);
      for (const occurrence of own.value) {
        const issue = include(occurrence.id);
        if (issue)
          return Result.err(issue);
      }
    }
    for (let index = 0;index < node.childCount; index += 1) {
      const child = node.child(index);
      if (child.isLeaf)
        continue;
      const nested = validate(child);
      if (nested.isErr())
        return nested;
      for (const id of nested.value) {
        const issue = include(id);
        if (issue)
          return Result.err(issue);
      }
    }
    const result = Result.ok([...ids]);
    cache.set(node, result);
    return result;
  };
  return {
    validate,
    cachedIds: (node) => {
      const facts = cache.get(node);
      return facts?.isOk() ? facts.value : undefined;
    },
    validateSave: (doc) => {
      const facts = cache.get(doc);
      if (facts?.isOk() && facts.value.length === 0)
        return facts;
      cache.delete(doc);
      return validate(doc);
    }
  };
};
var saveOccurrenceValidator;
var assertNoteReferenceOccurrences = (doc) => {
  const validate = saveOccurrenceValidator ??= createOccurrenceValidator();
  const result = validate.validateSave(doc);
  if (result.isErr())
    panic(result.error.message);
};
var noteReferenceOccurrencePlugin = () => {
  const { validate } = createOccurrenceValidator();
  return new Plugin({
    filterTransaction(transaction) {
      if (!transaction.docChanged)
        return true;
      const result = validate(transaction.doc);
      if (result.isOk())
        return true;
      const replay = isHistoryTransaction(transaction) || transaction.getMeta(NOTE_OCCURRENCE_REPLAY_META) === true;
      transaction.setMeta(NOTE_OCCURRENCE_REPORT_META, replay ? new NoteReferenceReplayDefect({ message: result.error.message }) : result.error);
      return replay;
    },
    props: {
      transformPasted(slice) {
        const identities = new Map;
        const remint = (fragment) => {
          const nodes = [];
          fragment.forEach((node) => {
            const marks = node.marks.map((mark) => {
              if (mark.type.name !== "footnoteRef")
                return mark;
              const attrs = readFootnoteRefMarkAttrs(mark);
              if (!attrs.ok)
                return mark;
              const id = attrs.value.occurrenceId;
              let replacement = identities.get(id);
              if (replacement === undefined) {
                replacement = mintNoteReferenceOccurrenceId();
                identities.set(id, replacement);
              }
              return mark.type.create({
                ...mark.attrs,
                occurrenceId: replacement
              });
            });
            nodes.push(node.copy(remint(node.content)).mark(marks));
          });
          return Fragment.fromArray(nodes);
        };
        return new Slice(remint(slice.content), slice.openStart, slice.openEnd);
      }
    }
  });
};
export {
  NoteReferenceEditRefusal,
  NoteReferenceReplayDefect,
  assertNoteReferenceOccurrences,
  coalesceNoteReferenceOccurrences,
  markNoteReferenceReplay,
  mintNoteReferenceOccurrenceId,
  noteReferenceOccurrencePlugin,
  noteReferenceTransactionIssue
};
