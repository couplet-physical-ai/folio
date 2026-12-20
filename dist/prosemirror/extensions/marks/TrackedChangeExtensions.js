// src/prosemirror/extensions/marks/TrackedChangeExtensions.ts
import { AUTHOR_COLORS, getAuthorColorIdx } from "../../../utils/authorColors.js";
import {
  expectTrackedChangeMarkAttrs,
  isTrackedRevisionAncestorArray
} from "../../attrs/index.js";
import { mintRevisionId } from "../../plugins/revisionIds.js";
import { createMarkExtension } from "../create.js";
import { authorFromClipboardRevision } from "../features/clipboardTrackedRevisions.js";
var insertionStyle = (color) => `color: ${color}; text-decoration-line: underline; text-decoration-color: ${color};`;
var deletionStyle = (color) => `color: ${color}; text-decoration-line: line-through; text-decoration-color: ${color};`;
var SUGGESTION_COLOR = "var(--suggestion-color, #6d3bd6)";
var SUGGESTION_TINT = "var(--suggestion-bg, color-mix(in oklch, #6d3bd6 12%, transparent))";
var SUGGESTION_TINT_LAYER = `linear-gradient(${SUGGESTION_TINT}, ${SUGGESTION_TINT})`;
var suggestedInsertionStyle = () => `color: ${SUGGESTION_COLOR}; text-decoration-line: underline; text-decoration-style: dotted; text-decoration-color: ${SUGGESTION_COLOR}; background-image: ${SUGGESTION_TINT_LAYER};`;
var suggestedDeletionStyle = () => `color: ${SUGGESTION_COLOR}; text-decoration-line: line-through; text-decoration-style: dotted; text-decoration-color: ${SUGGESTION_COLOR}; background-image: ${SUGGESTION_TINT_LAYER};`;
var revisionAncestorsFromDom = (serialized) => {
  if (serialized === undefined) {
    return null;
  }
  try {
    const value = JSON.parse(serialized);
    return isTrackedRevisionAncestorArray(value) ? value : false;
  } catch {
    return false;
  }
};
var clipboardRevisionAttrs = (dom) => ({
  revisionId: mintRevisionId(),
  author: authorFromClipboardRevision(dom.getAttribute("cite")),
  date: dom.getAttribute("datetime"),
  _docxRevisionAncestors: null
});
var InsertionExtension = createMarkExtension({
  name: "insertion",
  schemaMarkName: "insertion",
  markSpec: {
    attrs: {
      revisionId: { default: 0 },
      author: { default: "" },
      date: { default: null },
      utcDate: { default: null },
      moveKind: { default: null },
      initials: { default: null },
      provenance: { default: "user" },
      suggestionId: { default: null },
      _docxOuterWrapperCount: { default: null },
      _docxResolutionJoins: { default: null },
      _docxRevisionAncestors: { default: null },
      _docxCommentRangeBoundaries: { default: undefined }
    },
    inclusive: false,
    parseDOM: [
      {
        tag: "ins",
        getAttrs: (dom) => clipboardRevisionAttrs(dom)
      },
      {
        tag: "span.docx-insertion",
        getAttrs(dom) {
          const ancestors = revisionAncestorsFromDom(dom.dataset["revisionAncestors"]);
          if (ancestors === false) {
            return false;
          }
          return {
            revisionId: Number.parseInt(dom.dataset["revisionId"] ?? "0", 10),
            author: dom.dataset["author"] ?? "",
            date: dom.dataset["date"] ?? null,
            _docxOuterWrapperCount: dom.dataset["outerWrapperCount"] ? Number(dom.dataset["outerWrapperCount"]) : null,
            _docxRevisionAncestors: ancestors
          };
        }
      }
    ],
    toDOM(mark) {
      const {
        revisionId,
        author,
        date,
        provenance,
        suggestionId,
        _docxOuterWrapperCount,
        _docxRevisionAncestors
      } = expectTrackedChangeMarkAttrs(mark);
      const idx = getAuthorColorIdx(author);
      const color = AUTHOR_COLORS[idx] ?? "#000000";
      const datePart = date ? new Date(date).toLocaleDateString() : "";
      const titleParts = [author, datePart].filter(Boolean);
      const suggested = provenance === "suggested";
      return [
        "span",
        {
          class: suggested ? "docx-insertion docx-insertion--suggested" : "docx-insertion",
          "data-revision-id": String(revisionId),
          "data-author": author,
          "data-tc-author-idx": String(idx),
          ...suggested ? { "data-provenance": "suggested" } : {},
          ...suggested && suggestionId ? { "data-suggestion-id": suggestionId } : {},
          ...date ? { "data-date": date } : {},
          ..._docxOuterWrapperCount != null ? { "data-outer-wrapper-count": String(_docxOuterWrapperCount) } : {},
          ..._docxRevisionAncestors ? {
            "data-revision-ancestors": JSON.stringify(_docxRevisionAncestors)
          } : {},
          ...titleParts.length > 0 ? {
            title: `${suggested ? "Suggested" : "Inserted"}: ${titleParts.join(", ")}`
          } : {},
          style: suggested ? suggestedInsertionStyle() : insertionStyle(color)
        },
        0
      ];
    }
  }
});
var DeletionExtension = createMarkExtension({
  name: "deletion",
  schemaMarkName: "deletion",
  markSpec: {
    attrs: {
      revisionId: { default: 0 },
      author: { default: "" },
      date: { default: null },
      utcDate: { default: null },
      moveKind: { default: null },
      initials: { default: null },
      provenance: { default: "user" },
      suggestionId: { default: null },
      _historicalFormatting: { default: null },
      _docxOuterWrapperCount: { default: null },
      _docxResolutionJoins: { default: null },
      _docxRevisionAncestors: { default: null },
      _docxCommentRangeBoundaries: { default: undefined }
    },
    inclusive: false,
    parseDOM: [
      {
        tag: "del",
        getAttrs: (dom) => clipboardRevisionAttrs(dom)
      },
      {
        tag: "span.docx-deletion",
        getAttrs(dom) {
          const ancestors = revisionAncestorsFromDom(dom.dataset["revisionAncestors"]);
          if (ancestors === false) {
            return false;
          }
          return {
            revisionId: Number.parseInt(dom.dataset["revisionId"] ?? "0", 10),
            author: dom.dataset["author"] ?? "",
            date: dom.dataset["date"] ?? null,
            _docxOuterWrapperCount: dom.dataset["outerWrapperCount"] ? Number(dom.dataset["outerWrapperCount"]) : null,
            _docxRevisionAncestors: ancestors
          };
        }
      }
    ],
    toDOM(mark) {
      const {
        revisionId,
        author,
        date,
        provenance,
        suggestionId,
        _docxOuterWrapperCount,
        _docxRevisionAncestors
      } = expectTrackedChangeMarkAttrs(mark);
      const idx = getAuthorColorIdx(author);
      const color = AUTHOR_COLORS[idx] ?? "#000000";
      const datePart = date ? new Date(date).toLocaleDateString() : "";
      const titleParts = [author, datePart].filter(Boolean);
      const suggested = provenance === "suggested";
      return [
        "span",
        {
          class: suggested ? "docx-deletion docx-deletion--suggested" : "docx-deletion",
          "data-revision-id": String(revisionId),
          "data-author": author,
          "data-tc-author-idx": String(idx),
          ...suggested ? { "data-provenance": "suggested" } : {},
          ...suggested && suggestionId ? { "data-suggestion-id": suggestionId } : {},
          ...date ? { "data-date": date } : {},
          ..._docxOuterWrapperCount != null ? { "data-outer-wrapper-count": String(_docxOuterWrapperCount) } : {},
          ..._docxRevisionAncestors ? {
            "data-revision-ancestors": JSON.stringify(_docxRevisionAncestors)
          } : {},
          ...titleParts.length > 0 ? {
            title: `${suggested ? "Suggested deletion" : "Deleted"}: ${titleParts.join(", ")}`
          } : {},
          style: suggested ? suggestedDeletionStyle() : deletionStyle(color)
        },
        0
      ];
    }
  }
});
var RunPropertyChangeExtension = createMarkExtension({
  name: "runPropertyChange",
  schemaMarkName: "runPropertyChange",
  markSpec: {
    attrs: {
      changes: { default: [] },
      provenance: { default: "user" },
      suggestionId: { default: null }
    },
    inclusive: false,
    parseDOM: [{ tag: "span.docx-run-property-change" }],
    toDOM(mark) {
      const suggested = mark.attrs["provenance"] === "suggested";
      const suggestionId = mark.attrs["suggestionId"];
      return [
        "span",
        {
          class: suggested ? "docx-run-property-change docx-run-property-change--suggested" : "docx-run-property-change",
          ...suggested ? { "data-provenance": "suggested" } : {},
          ...suggested && typeof suggestionId === "string" ? { "data-suggestion-id": suggestionId } : {}
        },
        0
      ];
    }
  }
});
export {
  DeletionExtension,
  InsertionExtension,
  RunPropertyChangeExtension
};
