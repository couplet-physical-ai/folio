// src/prosemirror/noteReferenceReview.ts
import { setDocumentBodyComments } from "@stll/docx-core/model";
import { withoutLostCommentThreads } from "../ai-edits/comment-lifecycle.js";
import { visitCommentMarkers } from "../docx/commentAnchorIndex.js";
import {
  isSeparatorEndnote,
  isSeparatorFootnote
} from "../docx/footnoteParser.js";
import { expectFootnoteRefMarkAttrs } from "./attrs/index.js";
var noteKey = (kind, id) => `${kind}:${id}`;
var noteReferenceStates = (doc) => {
  const states = new Map;
  doc.descendants((node) => {
    if (!node.isText)
      return true;
    const reference = node.marks.find((mark) => mark.type.name === "footnoteRef");
    if (!reference)
      return false;
    const { id, noteType } = expectFootnoteRefMarkAttrs(reference);
    const key = noteKey(noteType === "endnote" ? "endnote" : "footnote", Number(id));
    const deleted = node.marks.some((mark) => mark.type.name === "deletion");
    if (!deleted || states.get(key) === "live") {
      states.set(key, "live");
    } else {
      states.set(key, "deleted");
    }
    return false;
  });
  return states;
};
var noteKeysReferencedIn = (content) => {
  const keys = new Set;
  const visit = (node) => {
    if (Array.isArray(node)) {
      for (const item of node)
        visit(item);
      return;
    }
    if (node === null || typeof node !== "object")
      return;
    const { type, id } = node;
    if ((type === "footnoteRef" || type === "endnoteRef") && typeof id === "number") {
      keys.add(noteKey(type === "footnoteRef" ? "footnote" : "endnote", id));
    }
    for (const value of Object.values(node))
      visit(value);
  };
  visit(content);
  return keys;
};
var referencedNotes = (document, skipped = new Set) => {
  const { headers, footers, footnotes, endnotes } = document.package;
  const kept = (kind) => (note) => !skipped.has(noteKey(kind, note.id));
  return noteKeysReferencedIn([
    document.package.document.content,
    [...headers?.values() ?? [], ...footers?.values() ?? []],
    document.package.document.comments ?? [],
    (footnotes ?? []).filter(kept("footnote")),
    (endnotes ?? []).filter(kept("endnote"))
  ]);
};
var anchoredComments = (stories) => {
  const ids = new Set;
  for (const blocks of stories)
    visitCommentMarkers(blocks, ({ item }) => ids.add(item.id));
  return ids;
};
var heldUnreferencedNotes = (source) => {
  const referenced = referencedNotes(source);
  const held = new Set;
  const { footnotes, endnotes } = source.package;
  for (const note of footnotes ?? []) {
    const key = noteKey("footnote", note.id);
    if (!referenced.has(key))
      held.add(key);
  }
  for (const note of endnotes ?? []) {
    const key = noteKey("endnote", note.id);
    if (!referenced.has(key))
      held.add(key);
  }
  return held;
};
var withoutUnreferencedNotes = (document, heldUnreferenced) => {
  const referenced = referencedNotes(document);
  const { footnotes, endnotes, headers, footers } = document.package;
  const keeps = (kind) => (note) => (kind === "footnote" ? isSeparatorFootnote(note) : isSeparatorEndnote(note)) || referenced.has(noteKey(kind, note.id)) || heldUnreferenced.has(noteKey(kind, note.id));
  const keptFootnotes = footnotes?.filter(keeps("footnote"));
  const keptEndnotes = endnotes?.filter(keeps("endnote"));
  if (keptFootnotes?.length === footnotes?.length && keptEndnotes?.length === endnotes?.length) {
    return document;
  }
  const removed = [
    ...(footnotes ?? []).filter((note) => !keeps("footnote")(note)),
    ...(endnotes ?? []).filter((note) => !keeps("endnote")(note))
  ];
  const comments = document.package.document.comments;
  const keptComments = comments ? withoutLostCommentThreads(comments, {
    anchoredBefore: anchoredComments(removed.map((note) => note.content)),
    anchoredNow: anchoredComments([
      document.package.document.content,
      ...[...headers?.values() ?? [], ...footers?.values() ?? []].map((part) => part.content),
      ...[...keptFootnotes ?? [], ...keptEndnotes ?? []].map((note) => note.content)
    ])
  }) : undefined;
  const documentBody = { ...document.package.document };
  if (keptComments !== undefined && keptComments.length !== comments?.length) {
    setDocumentBodyComments(documentBody, keptComments);
  }
  return {
    ...document,
    package: {
      ...document.package,
      ...keptFootnotes !== undefined && { footnotes: keptFootnotes },
      ...keptEndnotes !== undefined && { endnotes: keptEndnotes },
      ...keptComments !== undefined && keptComments.length !== comments?.length && { document: documentBody }
    }
  };
};
export {
  heldUnreferencedNotes,
  noteKeysReferencedIn,
  noteReferenceStates,
  referencedNotes,
  withoutUnreferencedNotes
};
