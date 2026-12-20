// src/prosemirror/extensions/features/pasteCleanup.ts
import { Fragment, Slice } from "prosemirror-model";
import { htmlCommentEnd } from "../../../utils/htmlComments.js";
import { stripXmlDeclarations } from "../../../utils/stripXmlDeclarations.js";
import { readBookmarkBoundaryAttrs } from "../../bookmarkBoundaryAttrs.js";
import {
  findInvalidBookmarkBoundaryIds
} from "../../bookmarkBoundaryIntegrity.js";
import {
  readMoveRangeBoundaryAttrs
} from "../../moveRangeBoundaryAttrs.js";
function stripHtmlComments(html) {
  const lower = html.toLowerCase();
  let result = "";
  let cursor = 0;
  while (cursor < html.length) {
    const commentStart = html.indexOf("<!--", cursor);
    if (commentStart === -1) {
      result += html.slice(cursor);
      break;
    }
    const styleStart = lower.indexOf("<style", cursor);
    if (styleStart !== -1 && styleStart < commentStart) {
      const openTagEnd = html.indexOf(">", styleStart);
      const closeStart = openTagEnd === -1 ? -1 : lower.indexOf("</style", openTagEnd + 1);
      const closeTagEnd = closeStart === -1 ? -1 : html.indexOf(">", closeStart);
      if (closeTagEnd === -1) {
        result += html.slice(cursor);
        break;
      }
      result += html.slice(cursor, closeTagEnd + 1);
      cursor = closeTagEnd + 1;
      continue;
    }
    result += html.slice(cursor, commentStart);
    const commentEnd = htmlCommentEnd(html, commentStart);
    if (commentEnd === null) {
      break;
    }
    cursor = commentEnd;
  }
  return result;
}
function stripMsoStyles(html) {
  return html.replace(/(\s+)style=(?:"([^"]*)"|'([^']*)')/gi, (_match, ws, dq, sq) => {
    const raw = dq ?? sq ?? "";
    const quote = dq === undefined ? "'" : '"';
    const kept = splitStyleDeclarations(raw).map((declaration) => declaration.trim()).filter((declaration) => declaration.length > 0 && !/^mso-/i.test(declaration)).join("; ");
    return kept ? `${ws}style=${quote}${kept}${quote}` : "";
  });
}
function splitStyleDeclarations(value) {
  const declarations = [];
  let current = "";
  let parenDepth = 0;
  let quote = null;
  for (const char of value) {
    if (quote !== null) {
      current += char;
      if (char === quote) {
        quote = null;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(") {
      parenDepth++;
    } else if (char === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
    } else if (char === ";" && parenDepth === 0) {
      declarations.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  if (current) {
    declarations.push(current);
  }
  return declarations;
}
var TAG_TAIL = `(?:"[^"]*"|'[^']*'|[^>"'])*`;
var NAMESPACED_TAG = new RegExp(`<\\/?(?:[owvm]|st\\d+):${TAG_TAIL}>`, "gi");
var STRAY_XML_TAG = new RegExp(`<\\/?xml${TAG_TAIL}>`, "gi");
var NOISE_TAG = new RegExp(`<\\/?(?:font|meta|link)${TAG_TAIL}>`, "gi");
var EMPTY_SPAN = new RegExp(`<span(?:\\s${TAG_TAIL})?><\\/span>`, "gi");
var MAX_EMPTY_SPAN_PASSES = 5;
var INTERNAL_CLIPBOARD_ATTR_PATTERN = /\s+data-docx-internal-clipboard(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/gi;
var TEXTBOX_ANCHOR_ATTR = /\s+data-docx-textbox-anchor(?:="[^"]*"|='[^']*')?/gi;
var HYPHEN_ELEMENT_ATTR = /\s+data-docx-hyphen-element(?:="[^"]*"|='[^']*'|=[^\s>]+)?/gi;
var BOOKMARK_BOUNDARY_ATTR = /\s+data-docx-bookmark-(?:boundary|id|name|col-first|col-last)(?:="[^"]*"|='[^']*'|=[^\s>]+)?/gi;
var RANGE_ANCHOR_ATTR = /\s+data-docx-range-anchor(?:="[^"]*"|='[^']*'|=[^\s>]+)?/gi;
var COMMENT_RANGE_BOUNDARY_ATTR = /\s+data-docx-comment-range-boundary(?:="[^"]*"|='[^']*'|=[^\s>]+)?/gi;
var MOVE_RANGE_BOUNDARY_ATTR = /\s+data-docx-move-range-boundary(?:="[^"]*"|='[^']*'|=[^\s>]+)?/gi;
var STRUCTURED_FIELD_ATTR = /\s+data-field-structured(?:="[^"]*"|='[^']*'|=[^\s>]+)?/gi;
var FIELD_CODE_ATTR = /\s+data-field-code(?:="[^"]*"|'[^']*'|=[^\s>]+)?/gi;
function hasInternalClipboardCapability(html, token) {
  if (!token) {
    return false;
  }
  INTERNAL_CLIPBOARD_ATTR_PATTERN.lastIndex = 0;
  for (const match of html.matchAll(INTERNAL_CLIPBOARD_ATTR_PATTERN)) {
    if ((match[1] ?? match[2] ?? match[3]) === token) {
      return true;
    }
  }
  return false;
}
function stripForeignTextBoxAnchors(html, internal) {
  if (internal) {
    return html;
  }
  return html.replace(TEXTBOX_ANCHOR_ATTR, "");
}
function stripForeignHyphenElements(html, internal) {
  if (internal) {
    return html;
  }
  return html.replace(HYPHEN_ELEMENT_ATTR, "");
}
function stripForeignBookmarkBoundaries(html, internal) {
  if (internal) {
    return html;
  }
  return html.replace(BOOKMARK_BOUNDARY_ATTR, "");
}
function stripForeignRangeCarriers(html, internal) {
  if (internal) {
    return html;
  }
  return html.replace(RANGE_ANCHOR_ATTR, "").replace(COMMENT_RANGE_BOUNDARY_ATTR, "").replace(MOVE_RANGE_BOUNDARY_ATTR, "");
}
function stripForeignStructuredFields(html, internal) {
  if (internal) {
    return html;
  }
  return html.replace(STRUCTURED_FIELD_ATTR, "").replace(FIELD_CODE_ATTR, "");
}
function stripEmptySpans(html, preserveInternalAtoms) {
  let current = html;
  for (let pass = 0;pass < MAX_EMPTY_SPAN_PASSES; pass++) {
    const next = current.replace(EMPTY_SPAN, (span) => {
      if (preserveInternalAtoms && /\bdata-docx-(?:bookmark-boundary|textbox-anchor|range-anchor|comment-range-boundary|move-range-boundary)\s*=/i.test(span)) {
        return span;
      }
      return "";
    });
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}
function cleanPastedHtml(html, options = {}) {
  if (!html) {
    return html;
  }
  try {
    const internal = hasInternalClipboardCapability(html, options.internalClipboardToken);
    let cleaned = stripHtmlComments(html);
    cleaned = stripXmlDeclarations(cleaned);
    cleaned = cleaned.replace(NAMESPACED_TAG, "");
    cleaned = cleaned.replace(STRAY_XML_TAG, "");
    cleaned = cleaned.replace(NOISE_TAG, "");
    cleaned = stripMsoStyles(cleaned);
    cleaned = stripEmptySpans(cleaned, internal);
    cleaned = stripForeignTextBoxAnchors(cleaned, internal);
    cleaned = stripForeignHyphenElements(cleaned, internal);
    cleaned = stripForeignBookmarkBoundaries(cleaned, internal);
    cleaned = stripForeignRangeCarriers(cleaned, internal);
    cleaned = stripForeignStructuredFields(cleaned, internal);
    cleaned = cleaned.replace(INTERNAL_CLIPBOARD_ATTR_PATTERN, "");
    return cleaned.trim();
  } catch {
    return "";
  }
}
function removeUnpairedBookmarkBoundaries(slice) {
  const boundaries = [];
  let boundaryIndex = 0;
  slice.content.descendants((node) => {
    if (node.type.name !== "bookmarkBoundary") {
      return true;
    }
    const result = readBookmarkBoundaryAttrs(node);
    if (!result.ok) {
      return false;
    }
    const attrs = result.value;
    boundaries.push({
      id: attrs.id,
      type: attrs.type,
      position: boundaryIndex
    });
    boundaryIndex += 1;
    return false;
  });
  const invalidIds = findInvalidBookmarkBoundaryIds(boundaries);
  const filterFragment = (fragment) => {
    const children = [];
    fragment.forEach((node) => {
      if (node.type.name === "bookmarkBoundary") {
        const result = readBookmarkBoundaryAttrs(node);
        if (result.ok && !invalidIds.has(result.value.id)) {
          children.push(node);
        }
        return;
      }
      children.push(node.childCount === 0 ? node : node.copy(filterFragment(node.content)));
    });
    return Fragment.fromArray(children);
  };
  return new Slice(filterFragment(slice.content), slice.openStart, slice.openEnd);
}
var moveRangeKey = (marker) => {
  const kind = marker.type.startsWith("moveFrom") ? "moveFrom" : "moveTo";
  return `${kind}:${marker.id}`;
};
var moveRangeBoundaryType = (marker) => marker.type.endsWith("Start") ? "start" : "end";
var standingMoveRanges = (doc, replaced) => {
  const standing = new Set;
  doc.descendants((node, position) => {
    if (node.type.name !== "moveRangeBoundary" && node.type.name !== "blockMoveRangeBoundary")
      return true;
    const goes = position >= replaced.from && position + node.nodeSize <= replaced.to;
    const result = readMoveRangeBoundaryAttrs(node);
    if (result.ok && !goes)
      standing.add(moveRangeKey(result.value));
    return false;
  });
  return standing;
};
function removeUnpairedMoveRangeBoundaries(slice, destination) {
  const summaries = new Map;
  const malformedNodes = new Set;
  let boundaryIndex = 0;
  slice.content.descendants((node) => {
    if (node.type.name !== "moveRangeBoundary") {
      return true;
    }
    const result = readMoveRangeBoundaryAttrs(node);
    if (!result.ok) {
      malformedNodes.add(node);
      return false;
    }
    const key = moveRangeKey(result.value);
    const summary = summaries.get(key) ?? {
      startPositions: [],
      endPositions: []
    };
    summary[moveRangeBoundaryType(result.value) === "start" ? "startPositions" : "endPositions"].push(boundaryIndex);
    summaries.set(key, summary);
    boundaryIndex += 1;
    return false;
  });
  const standing = destination === undefined || summaries.size === 0 ? undefined : standingMoveRanges(destination.doc, destination.replaced);
  const invalidKeys = new Set;
  for (const [key, { startPositions, endPositions }] of summaries) {
    const start = startPositions.at(0);
    const end = endPositions.at(0);
    if (startPositions.length !== 1 || endPositions.length !== 1 || start === undefined || end === undefined || start >= end || standing?.has(key) === true) {
      invalidKeys.add(key);
    }
  }
  const filterFragment = (fragment) => {
    const children = [];
    fragment.forEach((node) => {
      if (node.type.name === "moveRangeBoundary") {
        const result = readMoveRangeBoundaryAttrs(node);
        if (result.ok && !malformedNodes.has(node) && !invalidKeys.has(moveRangeKey(result.value))) {
          children.push(node);
        }
        return;
      }
      children.push(node.childCount === 0 ? node : node.copy(filterFragment(node.content)));
    });
    return Fragment.fromArray(children);
  };
  return new Slice(filterFragment(slice.content), slice.openStart, slice.openEnd);
}
export {
  cleanPastedHtml,
  removeUnpairedBookmarkBoundaries,
  removeUnpairedMoveRangeBoundaries
};
