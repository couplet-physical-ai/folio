// src/prosemirror/extensions/nodes/BookmarkBoundaryExtension.ts
import { Plugin } from "prosemirror-state";
import {
  readParagraphAttrs,
  readTableAttrs,
  readTableRowAttrs
} from "../../attrs/index.js";
import { readBookmarkBoundaryAttrs } from "../../bookmarkBoundaryAttrs.js";
import {
  findInvalidBookmarkBoundaryIds
} from "../../bookmarkBoundaryIntegrity.js";
import { createNodeExtension } from "../create.js";
import { BLOCK_BOOKMARK_BOUNDARY_NODE_NAME } from "./BlockBookmarkBoundaryExtension.js";
import {
  bookmarkBoundaryAttrSpec,
  bookmarkBoundaryDomAttributes,
  parseBookmarkBoundaryDom
} from "./bookmarkBoundaryDom.js";
import { INLINE_ANCHOR_DOM_STYLE } from "./inlineAnchorDom.js";
var BOOKMARK_BOUNDARY_NODE_NAME = "bookmarkBoundary";
var BOUNDARY_NODE_NAMES = new Set([
  BOOKMARK_BOUNDARY_NODE_NAME,
  BLOCK_BOOKMARK_BOUNDARY_NODE_NAME
]);
var positionedBookmarksOf = (node) => {
  const attrs = node.type.name === "table" ? readTableAttrs(node) : readTableRowAttrs(node);
  return attrs.ok ? attrs.value._bookmarks ?? [] : [];
};
var censusByDoc = new WeakMap;
var boundaryCensus = (doc) => {
  const cached = censusByDoc.get(doc);
  if (cached !== undefined)
    return cached;
  const census = collectInvalidBoundaries(doc);
  censusByDoc.set(doc, census);
  return census;
};
var collectInvalidBoundaries = (doc) => {
  const boundaries = [];
  const malformedBoundaries = [];
  const paragraphBookmarkIds = new Set;
  doc.descendants((node, position) => {
    if (node.type.name === "paragraph") {
      const attrs = readParagraphAttrs(node);
      if (attrs.ok) {
        for (const bookmark of attrs.value.bookmarks ?? []) {
          paragraphBookmarkIds.add(bookmark.id);
        }
      }
    }
    if (node.type.name === "table" || node.type.name === "tableRow") {
      for (const { marker } of positionedBookmarksOf(node)) {
        boundaries.push({
          id: marker.id,
          type: marker.type === "bookmarkStart" ? "start" : "end",
          position,
          node
        });
      }
    }
    if (!BOUNDARY_NODE_NAMES.has(node.type.name)) {
      return true;
    }
    const result = readBookmarkBoundaryAttrs(node);
    if (!result.ok) {
      malformedBoundaries.push({ position, node, id: null });
      return false;
    }
    const attrs = result.value;
    const boundary = { id: attrs.id, type: attrs.type, position, node };
    boundaries.push(boundary);
    return false;
  });
  const invalidIds = findInvalidBookmarkBoundaryIds(boundaries, paragraphBookmarkIds);
  const counts = new Map;
  for (const { id, type } of boundaries) {
    const count = counts.get(id) ?? { starts: 0, ends: 0 };
    if (type === "start")
      count.starts += 1;
    else
      count.ends += 1;
    counts.set(id, count);
  }
  const unpairedIds = new Set;
  for (const id of invalidIds) {
    const count = counts.get(id);
    if (count !== undefined && count.starts <= 1 && count.ends <= 1 && !paragraphBookmarkIds.has(id))
      unpairedIds.add(id);
  }
  return {
    invalid: [
      ...boundaries.filter(({ id, node }) => invalidIds.has(id) && BOUNDARY_NODE_NAMES.has(node.type.name)),
      ...malformedBoundaries
    ],
    unpairedIds
  };
};
var BookmarkBoundaryExtension = createNodeExtension({
  name: BOOKMARK_BOUNDARY_NODE_NAME,
  schemaNodeName: BOOKMARK_BOUNDARY_NODE_NAME,
  nodeSpec: (options) => ({
    inline: true,
    group: "inline",
    marks: "_",
    atom: true,
    selectable: false,
    attrs: bookmarkBoundaryAttrSpec,
    parseDOM: [
      {
        tag: "span[data-docx-bookmark-boundary]",
        getAttrs: (dom) => parseBookmarkBoundaryDom(dom, options.getInternalClipboardToken?.())
      }
    ],
    toDOM(node) {
      return [
        "span",
        {
          ...bookmarkBoundaryDomAttributes(node, options.getInternalClipboardToken?.()),
          style: INLINE_ANCHOR_DOM_STYLE
        }
      ];
    }
  }),
  onSchemaReady: () => ({
    plugins: [
      new Plugin({
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some(({ docChanged }) => docChanged)) {
            return null;
          }
          const { invalid, unpairedIds } = boundaryCensus(newState.doc);
          if (invalid.length === 0) {
            return null;
          }
          const { unpairedIds: alreadyUnpaired } = boundaryCensus(oldState.doc);
          const invalidBoundaries = invalid.filter(({ id }) => id === null || !unpairedIds.has(id) || !alreadyUnpaired.has(id));
          if (invalidBoundaries.length === 0) {
            return null;
          }
          const transaction = newState.tr;
          for (const { node, position } of invalidBoundaries.toSorted((first, second) => second.position - first.position)) {
            transaction.delete(position, position + node.nodeSize);
          }
          return transaction;
        }
      })
    ]
  })
});
export {
  BOOKMARK_BOUNDARY_NODE_NAME,
  BookmarkBoundaryExtension
};
