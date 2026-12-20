// src/ai-suggestions/apply.ts
import { addTrackedDeletionMark } from "../prosemirror/addTrackedDeletionMark.js";
import {
  mintRevisionId,
  seedRevisionIdsFromDoc
} from "../prosemirror/plugins/revisionIds.js";
import { resolveSuggestionAnchor } from "./conflict.js";
function applySuggestions(options) {
  const { view, suggestions, mode, author } = options;
  const applied = [];
  const stale = [];
  if (suggestions.length === 0) {
    return { applied, stale };
  }
  const resolved = [];
  for (const suggestion of suggestions) {
    const anchor = resolveSuggestionAnchor(view.state.doc, suggestion);
    if (!anchor) {
      stale.push(suggestion.id);
      continue;
    }
    resolved.push({ suggestion, from: anchor.from, to: anchor.to });
  }
  if (resolved.length === 0) {
    return { applied, stale };
  }
  resolved.sort((a, b) => b.from - a.from || b.to - a.to);
  const accepted = [];
  for (const entry of resolved) {
    const following = accepted.at(-1);
    if (following !== undefined && entry.to > following.from) {
      stale.push(entry.suggestion.id);
      continue;
    }
    accepted.push(entry);
  }
  const tr = view.state.tr;
  if (mode === "direct") {
    for (const { suggestion, from, to } of accepted) {
      tr.insertText(suggestion.suggestedText, from, to);
      applied.push(suggestion.id);
    }
  } else {
    const insertionType = view.state.schema.marks["insertion"];
    const deletionType = view.state.schema.marks["deletion"];
    if (!insertionType || !deletionType) {
      return {
        applied,
        stale: [...stale, ...accepted.map((r) => r.suggestion.id)]
      };
    }
    const date = new Date().toISOString();
    seedRevisionIdsFromDoc(view.state.doc);
    for (const { suggestion, from, to } of accepted) {
      const revisionId = mintRevisionId();
      const attrs = { revisionId, author, date };
      if (suggestion.suggestedText.length > 0) {
        tr.insertText(suggestion.suggestedText, to, to);
        tr.addMark(to, to + suggestion.suggestedText.length, insertionType.create(attrs));
      }
      if (to > from) {
        addTrackedDeletionMark({
          insertionPolicy: "preserve-pending",
          tr,
          from,
          to,
          mark: deletionType.create(attrs)
        });
      }
      applied.push(suggestion.id);
    }
  }
  if (tr.docChanged) {
    view.dispatch(tr);
  }
  return { applied, stale };
}
export {
  applySuggestions
};
