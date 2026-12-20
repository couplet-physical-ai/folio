// src/docx/bookmarkParser.ts
import {
  parseBookmarkRangeMarker,
  parseCopyOriginMarker,
  parseMarkupRangeMarker
} from "./markupRangeMarker.js";
function parseBookmarkStart(node) {
  return { type: "bookmarkStart", ...parseBookmarkRangeMarker(node) };
}
function parseBookmarkEnd(node) {
  return {
    type: "bookmarkEnd",
    ...parseMarkupRangeMarker(node),
    ...parseCopyOriginMarker(node)
  };
}
function createBookmarkMap() {
  return {
    byId: new Map,
    byName: new Map,
    bookmarks: []
  };
}
function addBookmark(map, bookmark) {
  if (!map.byId.has(bookmark.id))
    map.byId.set(bookmark.id, bookmark);
  if (bookmark.name) {
    if (!map.byName.has(bookmark.name))
      map.byName.set(bookmark.name, bookmark);
  }
  map.bookmarks.push(bookmark);
}
function getBookmarkByName(map, name) {
  return map.byName.get(name);
}
function getBookmarkById(map, id) {
  return map.byId.get(id);
}
function hasBookmark(map, name) {
  return map.byName.has(name);
}
function getAllBookmarkNames(map) {
  return Array.from(map.byName.keys());
}
function isPointBookmark(start, end, contents) {
  return start.id === end.id && contents.length === 0;
}
function isTableBookmark(bookmark) {
  return bookmark.colFirst !== undefined || bookmark.colLast !== undefined;
}
function bookmarkToHref(bookmarkName) {
  return `#${bookmarkName}`;
}
function hrefToBookmarkName(href) {
  if (href.startsWith("#")) {
    return href.slice(1);
  }
  return null;
}
function isBuiltInBookmark(name) {
  if (!name) {
    return false;
  }
  if (name.startsWith("_")) {
    return true;
  }
  return false;
}
function isTocBookmark(name) {
  return name.startsWith("_Toc");
}
function isRefBookmark(name) {
  return name.startsWith("_Ref");
}
function getBookmarkType(name) {
  if (name === "_GoBack") {
    return "goBack";
  }
  if (isTocBookmark(name)) {
    return "toc";
  }
  if (isRefBookmark(name)) {
    return "ref";
  }
  if (isBuiltInBookmark(name)) {
    return "internal";
  }
  return "user";
}
function validateBookmarkPairs(starts, ends) {
  const startIds = new Set(starts.map((s) => s.id));
  const endIds = new Set(ends.map((e) => e.id));
  const unmatchedStarts = starts.filter((s) => !endIds.has(s.id));
  const unmatchedEnds = ends.filter((e) => !startIds.has(e.id));
  return {
    valid: unmatchedStarts.length === 0 && unmatchedEnds.length === 0,
    unmatchedStarts,
    unmatchedEnds
  };
}
function validateBookmarkName(name) {
  if (!name) {
    return { valid: false, error: "Bookmark name cannot be empty" };
  }
  if (name.length > 40) {
    return { valid: false, error: "Bookmark name cannot exceed 40 characters" };
  }
  if (!/^[a-zA-Z_]/u.test(name)) {
    return {
      valid: false,
      error: "Bookmark name must start with a letter or underscore"
    };
  }
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/u.test(name)) {
    return {
      valid: false,
      error: "Bookmark name can only contain letters, digits, and underscores"
    };
  }
  return { valid: true };
}
export {
  addBookmark,
  bookmarkToHref,
  createBookmarkMap,
  getAllBookmarkNames,
  getBookmarkById,
  getBookmarkByName,
  getBookmarkType,
  hasBookmark,
  hrefToBookmarkName,
  isBuiltInBookmark,
  isPointBookmark,
  isRefBookmark,
  isTableBookmark,
  isTocBookmark,
  parseBookmarkEnd,
  parseBookmarkStart,
  validateBookmarkName,
  validateBookmarkPairs
};
