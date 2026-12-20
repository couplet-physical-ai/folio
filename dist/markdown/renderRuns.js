// src/markdown/renderRuns.ts
import { compileMarkdownToContent } from "@stll/docx-core";
import { getHyperlinkRuns } from "../docx/hyperlinkParser.js";
import {
  RELATIONSHIP_TYPES,
  resolveRelationshipIdOfType,
  resolveRelativePath
} from "../docx/relsParser.js";
import { decodeOoxmlSymbolCharacter } from "../utils/ooxmlSymbol.js";
import {
  wrapComment,
  wrapDeletion,
  wrapInsertion,
  wrapMoveFrom,
  wrapMoveTo
} from "./annotations.js";
import { countTextBoxLists } from "./countParagraphList.js";
import { escapeAltText, escapeInline, escapeLinkUrl } from "./escape.js";
import { registerImage } from "./images.js";
import { numberNoteReference, pushWarning } from "./internals.js";
var MARK_DELIMS = {
  bold: "**",
  italic: "*",
  code: "`",
  strike: "~~"
};
var MONOSPACE_FONTS = new Set([
  "consolas",
  "courier",
  "courier new",
  "menlo",
  "monaco",
  "sf mono",
  "jetbrains mono",
  "fira code",
  "fira mono",
  "source code pro",
  "roboto mono",
  "inconsolata",
  "lucida console",
  "monospace"
]);
function marksFor(run) {
  const f = run.formatting;
  if (!f) {
    return [];
  }
  const out = [];
  if (f.strike) {
    out.push("strike");
  }
  if (f.bold) {
    out.push("bold");
  }
  if (f.italic) {
    out.push("italic");
  }
  const ascii = f.fontFamily?.ascii?.toLowerCase();
  if (ascii && MONOSPACE_FONTS.has(ascii)) {
    out.push("code");
  }
  return out;
}
var splitEdgeWhitespace = (text) => {
  const start = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  return {
    leading: text.slice(0, start),
    core: text.slice(start, Math.max(start, end)),
    trailing: text.slice(Math.max(start, end))
  };
};
function applyMarks(text, marks) {
  const { leading, core, trailing } = splitEdgeWhitespace(text);
  if (!core || marks.length === 0) {
    return text;
  }
  if (marks.includes("code")) {
    const literal = core.replace(/\\(?<char>[\\`*[\]_<~])/gu, "$<char>");
    let longestRun = 0;
    for (const m of literal.matchAll(/`+/gu)) {
      longestRun = Math.max(longestRun, m[0].length);
    }
    const fence = "`".repeat(longestRun + 1);
    const pad = literal.startsWith("`") || literal.endsWith("`") ? " " : "";
    return `${leading}${fence}${pad}${literal}${pad}${fence}${trailing}`;
  }
  let out = core;
  for (const m of marks) {
    const d = MARK_DELIMS[m];
    out = `${d}${out}${d}`;
  }
  return `${leading}${out}${trailing}`;
}
var UNKNOWN_NEIGHBORS = { before: undefined, after: undefined };
var isBlank = (ch) => ch === "" || ch !== undefined && /\s/u.test(ch);
var GROUPING_ORDER = ["italic", "bold", "strike"];
var GROUPING_ORDERS = [
  GROUPING_ORDER,
  ["bold", "italic", "strike"]
];
var SHARED_STRIKE_ORDERS = [...GROUPING_ORDERS, "shared-strike"];
var STRIKE_FIRST = ["strike", "italic", "bold"];
var punctuationFor = (mark) => (ch) => {
  if (ch === undefined || ch === "" || ch === "~")
    return false;
  if (mark !== "strike" && ch === "*")
    return false;
  return /[\p{P}\p{S}]/u.test(ch);
};
var INLINE_UNIT = /\\[\s\S]|\[\^e?\d+\]|[\s\S]/gu;
function wrapFlanking(inner, mark, { before, after }) {
  const isPunctuation = punctuationFor(mark);
  const opensAfter = (ch) => isBlank(ch) || isPunctuation(ch);
  const units = Array.from(inner.matchAll(INLINE_UNIT), ([unit]) => unit);
  const isPunctuationUnit = (unit) => unit.length === 2 && unit.startsWith("\\") || isPunctuation(unit);
  let start = 0;
  let end = units.length;
  let outside = before;
  for (;; ) {
    const unit = units[start];
    if (unit === undefined || start >= end)
      break;
    const opens = !isBlank(unit) && (!isPunctuationUnit(unit) || opensAfter(outside));
    if (opens)
      break;
    outside = unit.at(-1);
    start++;
  }
  outside = after;
  for (;; ) {
    const unit = units[end - 1];
    if (unit === undefined || end <= start)
      break;
    const closes = !isBlank(unit) && (!isPunctuationUnit(unit) || opensAfter(outside));
    if (closes)
      break;
    outside = unit.at(0);
    end--;
  }
  return units.slice(0, start).join("") + applyMarks(units.slice(start, end).join(""), start < end ? [mark] : []) + units.slice(end).join("");
}
var writesNothing = (ctx, item) => {
  switch (item.type) {
    case "bookmarkStart":
    case "bookmarkEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
    case "preservedInline":
      return true;
    case "commentRangeStart":
    case "commentRangeEnd":
    case "commentReference":
      return ctx.opts.comments === "strip";
    case "mathEquation":
      return !item.plainText;
    case "inlineSdt":
    case "inlineWrapper":
      return item.content.every((child) => writesNothing(ctx, child));
    case "run":
    case "hyperlink":
    case "simpleField":
    case "complexField":
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
      return false;
    default: {
      const unhandled = item;
      return unhandled;
    }
  }
};
var pieceStart = (piece, outer, order) => {
  const first = piece.text.match(INLINE_UNIT)?.[0];
  if (first === undefined || isBlank(first))
    return first;
  const opens = order.find((mark) => piece.marks.has(mark) && !outer.has(mark));
  if (opens === undefined)
    return first;
  return opens === "strike" ? "~" : "*";
};
function renderPieces(pieces, outer, edges, order) {
  const orderAt = (index) => {
    if (order !== "shared-strike")
      return order;
    return pieces[index + 1]?.marks.has("strike") ? STRIKE_FIRST : GROUPING_ORDER;
  };
  let out = "";
  let index = 0;
  while (index < pieces.length) {
    const piece = pieces[index];
    if (!piece)
      break;
    const mark = orderAt(index).find((key) => piece.marks.has(key) && !outer.has(key));
    if (mark === undefined) {
      out += piece.text;
      index++;
      continue;
    }
    let last = index;
    while (pieces[last + 1]?.marks.has(mark))
      last++;
    const next = pieces[last + 1];
    const around = {
      before: out.length > 0 ? out.at(-1) : edges.before,
      after: next === undefined ? edges.after : pieceStart(next, outer, orderAt(last + 1))
    };
    const inner = renderPieces(pieces.slice(index, last + 1), new Set([...outer, mark]), around, order);
    out += wrapFlanking(inner, mark, around);
    index = last + 1;
  }
  return out;
}
function renderedStart(item) {
  if (item?.type !== "hyperlink")
    return;
  const link = item;
  return link.href || link.anchor ? "[" : undefined;
}
function renderRunContent(ctx, pkg, content, paraId) {
  let out = "";
  for (const item of content) {
    switch (item.type) {
      case "text":
        out += escapeInline(item.text);
        break;
      case "tab":
        out += "\t";
        break;
      case "break":
        if (item.breakType === "page") {} else {
          out += `  
`;
        }
        break;
      case "symbol":
        out += escapeInline(decodeOoxmlSymbolCharacter(item.char) ?? item.char);
        break;
      case "softHyphen":
        break;
      case "noBreakHyphen":
        out += "‑";
        break;
      case "preservedXml":
        out += escapeInline(item.text);
        break;
      case "footnoteRef":
      case "endnoteRef": {
        if (ctx.opts.footnotes === "strip") {
          break;
        }
        out += numberNoteReference(ctx, item.type === "endnoteRef" ? "endnote" : "footnote", item.id);
        break;
      }
      case "noteMarker":
        break;
      case "drawing": {
        const ref = resolveRelationshipIdOfType(pkg?.relationships, item.image.rId, RELATIONSHIP_TYPES.image);
        const media = ref.status === "resolved" ? pkg?.media?.get(resolveRelativePath("word/document.xml", ref.relationship.target)) : undefined;
        if (media) {
          const reg = registerImage(ctx, media, item.image, paraId);
          const alt = reg.alt ? escapeAltText(reg.alt) : "";
          out += `![${alt}](${reg.virtualPath})`;
          break;
        }
        if (item.image.src) {
          const alt = item.image.alt ?? item.image.title ?? item.image.filename ?? "";
          out += `![${escapeAltText(alt)}](${item.image.src})`;
          break;
        }
        pushWarning(ctx, `image rId=${item.image.rId ?? "(absent)"} not resolvable`);
        break;
      }
      case "shape":
        countTextBoxLists(ctx, pkg, item.shape);
        pushWarning(ctx, "shape not representable in markdown");
        break;
      case "fieldChar":
      case "instrText":
        break;
      default:
        break;
    }
  }
  return out;
}
function pieceOf(ctx, pkg, run, paraId) {
  const inner = renderRunContent(ctx, pkg, run.content, paraId);
  if (!inner) {
    return null;
  }
  const marks = marksFor(run);
  if (!marks.includes("code")) {
    return { text: inner, marks: new Set(marks) };
  }
  const text = inner.split(`
`).map((line) => applyMarks(line, marks)).join(`
`);
  return { text, marks: new Set };
}
var joinedRuns = (runs) => {
  const joined = [];
  for (const run of runs) {
    if (run.formatting?.hidden)
      continue;
    const last = joined.at(-1);
    if (last === undefined || marksFor(last).join() !== marksFor(run).join()) {
      joined.push(run);
      continue;
    }
    joined[joined.length - 1] = {
      ...last,
      content: withTextJoined([...last.content, ...run.content])
    };
  }
  return joined;
};
var withTextJoined = (content) => {
  const out = [];
  for (const item of content) {
    const last = out.at(-1);
    if (item.type === "text" && last?.type === "text")
      out[out.length - 1] = { ...last, text: last.text + item.text };
    else
      out.push(item);
  }
  return out;
};
var readLine = (line) => compileMarkdownToContent(line).content.flatMap((block) => block.type === "paragraph" ? block.content : []).flatMap((item) => item.type === "hyperlink" ? item.children : [item]).flatMap((item) => {
  if (item.type !== "run")
    return [{ char: "\x00", marks: new Set }];
  const marks = new Set(GROUPING_ORDER.filter((key) => item.formatting?.[key] === true));
  return item.content.flatMap((content) => content.type === "text" ? Array.from(content.text, (char) => ({ char, marks })) : [{ char: "\x00", marks }]);
});
var sameMarks = (left, right) => left.size === right.size && [...left].every((key) => right.has(key));
var readBack = (rendered, pieces, edges) => {
  const side = (ch) => {
    if (ch === undefined)
      return "x";
    return ch === "" ? " " : ch;
  };
  const line = (inner) => `x ${side(edges.before)}${inner}${side(edges.after)} x`;
  const read = readLine(line(rendered));
  const plain = readLine(line(pieces.map(({ text }) => text).join("")));
  if (read.map(({ char }) => char).join("") !== plain.map(({ char }) => char).join("")) {
    return null;
  }
  const expected = pieces.flatMap(({ text, marks }) => readLine(`x${text}x`).slice(1, -1).map(({ char }) => ({ char, marks })));
  const start = Array.from(`x ${side(edges.before)}`).length;
  const end = Array.from(`${side(edges.after)} x`).length;
  if (read.length !== start + expected.length + end) {
    return read.every(({ marks }) => marks.size === 0) ? "text" : null;
  }
  let exact = true;
  for (const [index, { char, marks }] of expected.entries()) {
    const at = read[start + index];
    if (at?.char !== char)
      return null;
    if ([...at.marks].some((mark) => !marks.has(mark)))
      return null;
    if (/[\p{L}\p{N}]/u.test(char) && !sameMarks(at.marks, marks))
      exact = false;
  }
  return exact ? "exact" : "text";
};
function renderRuns(ctx, pkg, runs, paraId, edges = UNKNOWN_NEIGHBORS) {
  const pieces = joinedRuns(runs).flatMap((run) => pieceOf(ctx, pkg, run, paraId) ?? []);
  const plain = pieces.map(({ text }) => text).join("");
  if (!pieces.some(({ marks }) => marks.size > 0)) {
    return plain;
  }
  const orders = pieces.some(({ marks }, index) => marks.has("strike") && pieces[index + 1]?.marks.has("strike")) ? SHARED_STRIKE_ORDERS : GROUPING_ORDERS;
  let fallback;
  for (const split of [pieces, splitAtBlanks(pieces)]) {
    for (const order of orders) {
      for (const neighbors of [edges, UNKNOWN_NEIGHBORS]) {
        const rendered = renderPieces(split, new Set, neighbors, order);
        const read = readBack(rendered, pieces, edges);
        if (read === "exact")
          return rendered;
        if (read === "text")
          fallback ??= rendered;
      }
    }
  }
  return fallback ?? plain;
}
var splitAtBlanks = (pieces) => pieces.flatMap((piece) => {
  if (piece.marks.size === 0)
    return [piece];
  const parts = [];
  for (const [unit] of piece.text.matchAll(INLINE_UNIT)) {
    const marks = isBlank(unit) ? new Set : piece.marks;
    const last = parts.at(-1);
    if (last && last.marks === marks)
      last.text += unit;
    else
      parts.push({ text: unit, marks });
  }
  return parts;
});
function renderHyperlink(ctx, pkg, link, paraId) {
  const bracketed = Boolean(link.href ?? link.anchor);
  const inner = renderRuns(ctx, pkg, getHyperlinkRuns(link), paraId, bracketed ? { before: "[", after: "]" } : UNKNOWN_NEIGHBORS);
  if (!inner) {
    return "";
  }
  const { leading, core, trailing } = splitEdgeWhitespace(inner);
  if (!core)
    return inner;
  const href = link.href ?? (link.anchor ? `#${link.anchor}` : "");
  if (!href) {
    pushWarning(ctx, "hyperlink missing href and anchor; rendered as plain text");
    return inner;
  }
  if (ctx.opts.hyperlinks === "reference") {
    const refNumber = ctx.hyperlinkRefs.length + 1;
    ctx.hyperlinkRefs.push({ href, refNumber });
    return `${leading}[${core}][${refNumber}]${trailing}`;
  }
  return `${leading}[${core}](${escapeLinkUrl(href)})${trailing}`;
}
function renderTrackedWrapper(ctx, pkg, wrapper, paraId) {
  const renderChild = (child) => {
    switch (child.type) {
      case "run":
        return renderRuns(ctx, pkg, [child], paraId);
      case "hyperlink":
        return renderHyperlink(ctx, pkg, child, paraId);
      case "mathEquation":
        return child.plainText ? escapeInline(child.plainText) : "";
      case "inlineWrapper":
      case "inlineSdt":
        return renderParagraphInline(ctx, pkg, child.content, paraId, UNKNOWN_NEIGHBORS);
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return renderTrackedWrapper(ctx, pkg, child, paraId);
      case "simpleField":
      case "complexField":
        return renderParagraphInline(ctx, pkg, [child], paraId, UNKNOWN_NEIGHBORS);
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
      case "preservedInline":
        return "";
      default: {
        const unrendered = child;
        return unrendered;
      }
    }
  };
  const renderChildren = () => {
    let rendered = "";
    let runs = [];
    const flush = (after) => {
      if (runs.length === 0)
        return;
      rendered += renderRuns(ctx, pkg, runs, paraId, {
        before: rendered.length > 0 ? rendered.at(-1) : undefined,
        after
      });
      runs = [];
    };
    for (const child of wrapper.content) {
      if (child.type === "run") {
        runs.push(child);
        continue;
      }
      flush(renderedStart(child));
      rendered += renderChild(child);
    }
    flush(undefined);
    return rendered;
  };
  if (ctx.opts.trackedChanges === "clean") {
    if (wrapper.type === "insertion" || wrapper.type === "moveTo") {
      return renderChildren();
    }
    return "";
  }
  const inner = renderChildren();
  switch (wrapper.type) {
    case "insertion":
      return wrapInsertion(ctx, wrapper.info, inner);
    case "deletion":
      return wrapDeletion(ctx, wrapper.info, inner);
    case "moveFrom":
      return wrapMoveFrom(ctx, wrapper.info, inner);
    default:
      return wrapMoveTo(ctx, wrapper.info, inner);
  }
}
var cleanRevisionContent = (content) => content.flatMap((item) => {
  switch (item.type) {
    case "insertion":
    case "moveTo":
      return cleanRevisionContent(item.content);
    case "deletion":
    case "moveFrom":
      return [];
    default:
      return [item];
  }
});
var COMMENT_MARKER_TYPES = new Set([
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference"
]);
var commentMarkersOutsideRevisions = (content) => content.flatMap((item) => {
  switch (item.type) {
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
      break;
    default:
      return [item];
  }
  const parts = [];
  let held = [];
  const flush = () => {
    if (held.length > 0)
      parts.push({ ...item, content: held });
    held = [];
  };
  for (const child of commentMarkersOutsideRevisions(item.content)) {
    if (COMMENT_MARKER_TYPES.has(child.type)) {
      flush();
      parts.push(child);
    } else {
      held.push(child);
    }
  }
  flush();
  return parts;
});
function renderParagraphInline(ctx, pkg, content, paraId, edges = { before: "", after: "" }) {
  let out = "";
  const openComments = [];
  const hoistedContent = commentMarkersOutsideRevisions(content);
  const visibleContent = ctx.opts.trackedChanges === "clean" ? cleanRevisionContent(hoistedContent) : hoistedContent;
  const items = visibleContent.filter((item) => !writesNothing(ctx, item));
  const around = (index) => {
    const next = items[index + 1];
    return {
      before: out.length > 0 ? out.at(-1) : edges.before,
      after: next === undefined ? edges.after : renderedStart(next)
    };
  };
  for (let index = 0;index < items.length; index++) {
    const item = items[index];
    if (item === undefined)
      break;
    switch (item.type) {
      case "run": {
        const runs = [item];
        while (items[index + 1]?.type === "run") {
          runs.push(items[index + 1]);
          index++;
        }
        out += renderRuns(ctx, pkg, runs, paraId, around(index));
        break;
      }
      case "hyperlink":
        out += renderHyperlink(ctx, pkg, item, paraId);
        break;
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        out += renderTrackedWrapper(ctx, pkg, item, paraId);
        break;
      case "commentRangeStart":
        out += handleCommentStart(ctx, pkg, item, openComments, out.length);
        break;
      case "commentRangeEnd":
        out = handleCommentEnd(ctx, item, openComments, out);
        break;
      case "commentReference":
        out += renderPointComment(ctx, pkg, item.id);
        break;
      case "simpleField":
      case "complexField": {
        const runs = item.type === "simpleField" ? item.content : item.fieldResult;
        for (const child of runs) {
          out += child.type === "preservedInline" ? child.text : renderParagraphInline(ctx, pkg, [child], paraId, UNKNOWN_NEIGHBORS);
        }
        break;
      }
      case "inlineSdt":
      case "inlineWrapper":
        out += renderParagraphInline(ctx, pkg, item.content, paraId, around(index));
        break;
      case "mathEquation":
        if (item.plainText) {
          out += escapeInline(item.plainText);
        }
        break;
      default:
        break;
    }
  }
  while (openComments.length) {
    const slot = openComments.pop();
    if (!slot) {
      break;
    }
    if (!slot.comment || ctx.opts.comments === "strip") {
      continue;
    }
    out = applyCommentWrapping(ctx, slot, out);
  }
  return out;
}
function handleCommentStart(ctx, pkg, marker, openComments, startPos) {
  if (ctx.opts.comments === "strip") {
    openComments.push({ start: startPos, comment: undefined });
    return "";
  }
  const comment = pkg?.document.comments?.find((c) => c.id === marker.id);
  openComments.push({ start: startPos, comment });
  return "";
}
function renderPointComment(ctx, pkg, id) {
  if (ctx.opts.comments === "strip") {
    return "";
  }
  const comment = pkg?.document.comments?.find((c) => c.id === id);
  if (!comment) {
    return "";
  }
  if (ctx.opts.comments === "sidecar") {
    const markerNumber = ctx.commentRefs.length + 1;
    ctx.commentRefs.push({ commentId: comment.id, markerNumber });
    return `[^c${markerNumber}]`;
  }
  return wrapComment(ctx, { id: comment.id, author: comment.author }, "");
}
function handleCommentEnd(ctx, _marker, openComments, current) {
  const slot = openComments.pop();
  if (!slot || !slot.comment || ctx.opts.comments === "strip") {
    return current;
  }
  return applyCommentWrapping(ctx, slot, current);
}
function applyCommentWrapping(ctx, slot, current) {
  if (!slot.comment) {
    return current;
  }
  const before = current.slice(0, slot.start);
  const inner = current.slice(slot.start);
  if (ctx.opts.comments === "sidecar") {
    const markerNumber = ctx.commentRefs.length + 1;
    ctx.commentRefs.push({ commentId: slot.comment.id, markerNumber });
    return `${before}${inner}[^c${markerNumber}]`;
  }
  return before + wrapComment(ctx, { id: slot.comment.id, author: slot.comment.author }, inner);
}
export {
  applyMarks,
  renderParagraphInline
};
