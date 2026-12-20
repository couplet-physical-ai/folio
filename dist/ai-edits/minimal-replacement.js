// src/ai-edits/minimal-replacement.ts
import {
  planChangesAroundNoteReferences
} from "./note-references.js";
import { tokenizeWords } from "./word-diff.js";
var isHighSurrogate = (code) => code >= 55296 && code <= 56319;
var isLowSurrogate = (code) => code >= 56320 && code <= 57343;
var commonPrefixLength = (a, b) => {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a.charCodeAt(index) === b.charCodeAt(index)) {
    index++;
  }
  return index > 0 && isHighSurrogate(a.charCodeAt(index - 1)) ? index - 1 : index;
};
var commonSuffixLength = (a, b) => {
  const limit = Math.min(a.length, b.length);
  let length = 0;
  while (length < limit && a.charCodeAt(a.length - 1 - length) === b.charCodeAt(b.length - 1 - length)) {
    length++;
  }
  return length > 0 && isLowSurrogate(a.charCodeAt(a.length - length)) ? length - 1 : length;
};
var WORD_CHARACTER = /^[\p{L}\p{N}\p{M}\p{Pc}]$/u;
var codePointBefore = (text, index) => {
  const low = text.charCodeAt(index - 1);
  return index >= 2 && isLowSurrogate(low) && isHighSurrogate(text.charCodeAt(index - 2)) ? text.slice(index - 2, index) : text.slice(index - 1, index);
};
var codePointAt = (text, index) => String.fromCodePoint(text.codePointAt(index) ?? 0);
var isWordBoundary = (text, index) => index <= 0 || index >= text.length || !WORD_CHARACTER.test(codePointBefore(text, index)) || !WORD_CHARACTER.test(codePointAt(text, index));
var SINGLE_WORD = /^[^\p{L}\p{N}\p{M}\p{Pc}]*[\p{L}\p{N}\p{M}\p{Pc}]*[^\p{L}\p{N}\p{M}\p{Pc}]*$/u;
var wordAlignedLength = (left, right, length, fromEnd) => {
  for (let candidate = length;candidate > 0; candidate--) {
    const leftIndex = fromEnd ? left.length - candidate : candidate;
    const rightIndex = fromEnd ? right.length - candidate : candidate;
    if (isWordBoundary(left, leftIndex) && isWordBoundary(right, rightIndex)) {
      return candidate;
    }
  }
  return 0;
};
var trimChange = (source, change) => {
  let removed = source.slice(change.start, change.end);
  let inserted = change.text;
  let prefix = 0;
  let suffix = 0;
  for (const granularity of ["word", "letter"]) {
    const withinOneWord = SINGLE_WORD.test(removed) && SINGLE_WORD.test(inserted);
    if (granularity === "letter" && !withinOneWord) {
      break;
    }
    const sharedPrefix = commonPrefixLength(removed, inserted);
    const nextPrefix = withinOneWord ? sharedPrefix : wordAlignedLength(removed, inserted, sharedPrefix, false);
    removed = removed.slice(nextPrefix);
    inserted = inserted.slice(nextPrefix);
    const sharedSuffix = commonSuffixLength(removed, inserted);
    const nextSuffix = withinOneWord ? sharedSuffix : wordAlignedLength(removed, inserted, sharedSuffix, true);
    removed = removed.slice(0, removed.length - nextSuffix);
    inserted = inserted.slice(0, inserted.length - nextSuffix);
    prefix += nextPrefix;
    suffix += nextSuffix;
    if (withinOneWord) {
      break;
    }
  }
  const trimmed = {
    start: change.start + prefix,
    end: change.end - suffix,
    text: inserted
  };
  return trimmed.start === trimmed.end && trimmed.text.length === 0 ? null : trimmed;
};
var reconstructs = (segments, source, replacement) => {
  let before = "";
  let after = "";
  for (const segment of segments) {
    if (segment.type !== "ins") {
      before += segment.text;
    }
    if (segment.type !== "del") {
      after += segment.text;
    }
  }
  return before === source && after === replacement;
};
var MAX_TOKEN_EDITS = 1024;
var shortestTokenDiff = (before, after, maxEdits = MAX_TOKEN_EDITS) => {
  const n = before.length;
  const m = after.length;
  const limit = Math.min(n + m, maxEdits);
  const offset = limit + 1;
  const frontier = new Int32Array(2 * limit + 3);
  const trace = [];
  let edits = -1;
  search:
    for (let d = 0;d <= limit; d++) {
      trace.push(frontier.slice(offset - d, offset + d + 1));
      for (let k = -d;k <= d; k += 2) {
        const down = k === -d || k !== d && frontier[offset + k - 1] < frontier[offset + k + 1];
        let x = down ? frontier[offset + k + 1] : frontier[offset + k - 1] + 1;
        let y = x - k;
        while (x < n && y < m && before[x] === after[y]) {
          x++;
          y++;
        }
        frontier[offset + k] = x;
        if (x >= n && y >= m) {
          edits = d;
          break search;
        }
      }
    }
  if (edits < 0) {
    return null;
  }
  const reversed = [];
  const push = (type, text) => {
    const last = reversed.at(-1);
    if (last?.type === type) {
      last.text = text + last.text;
    } else {
      reversed.push({ type, text });
    }
  };
  let x = n;
  let y = m;
  for (let d = edits;d > 0; d--) {
    const previous = trace[d];
    const at = (diagonal) => previous[diagonal + d];
    const k = x - y;
    const down = k === -d || k !== d && at(k - 1) < at(k + 1);
    const previousK = down ? k + 1 : k - 1;
    const previousX = at(previousK);
    const previousY = previousX - previousK;
    while (x > previousX && y > previousY) {
      x--;
      y--;
      push("equal", before[x]);
    }
    if (down) {
      y--;
      push("ins", after[y]);
    } else {
      x--;
      push("del", before[x]);
    }
  }
  while (x > 0 && y > 0) {
    x--;
    y--;
    push("equal", before[x]);
  }
  return reversed.toReversed();
};
var planTextChanges = (source, replacement) => {
  if (source === replacement) {
    return [];
  }
  const diffed = shortestTokenDiff(tokenizeWords(source), tokenizeWords(replacement));
  const segments = diffed !== null && reconstructs(diffed, source, replacement) ? diffed : [
    { type: "del", text: source },
    { type: "ins", text: replacement }
  ];
  return changesFromSegments(segments).flatMap((change) => trimChange(source, change) ?? []);
};
var changesFromSegments = (segments) => {
  const changes = [];
  let cursor = 0;
  let pending = null;
  for (const segment of segments) {
    if (segment.type === "equal") {
      if (pending !== null) {
        changes.push(pending);
        pending = null;
      }
      cursor += segment.text.length;
      continue;
    }
    pending ??= { start: cursor, end: cursor, text: "" };
    if (segment.type === "del") {
      cursor += segment.text.length;
      pending.end = cursor;
    } else {
      pending.text += segment.text;
    }
  }
  if (pending !== null) {
    changes.push(pending);
  }
  return changes;
};
var cutsInto = ({ offset, length }, position) => position > offset && position < offset + length;
var widenChangesToAtomicSpans = (source, changes, spans) => {
  if (spans.length === 0 || changes.length === 0) {
    return [...changes];
  }
  const windows = changes.map(({ start, end }) => {
    let from = start;
    let to = end;
    for (const span of spans) {
      if (cutsInto(span, from)) {
        from = span.offset;
      }
      if (cutsInto(span, to)) {
        to = span.offset + span.length;
      }
    }
    return { from, to };
  });
  const merged = [];
  let index = 0;
  while (index < changes.length) {
    const { from } = windows[index];
    let { to } = windows[index];
    const group = [changes[index]];
    index++;
    while (index < changes.length && windows[index].from < to) {
      to = Math.max(to, windows[index].to);
      group.push(changes[index]);
      index++;
    }
    let text = "";
    let cursor = from;
    for (const change of group) {
      text += source.slice(cursor, change.start) + change.text;
      cursor = change.end;
    }
    text += source.slice(cursor, to);
    merged.push({ start: from, end: to, text });
  }
  return merged;
};
var keptPositions = (source, changes) => {
  const kept = new Map;
  let shift = 0;
  let cursor = 0;
  for (const change of changes) {
    for (;cursor < change.start; cursor++) {
      kept.set(cursor, cursor + shift);
    }
    cursor = change.end;
    shift += change.text.length - (change.end - change.start);
  }
  for (;cursor < source.length; cursor++) {
    kept.set(cursor, cursor + shift);
  }
  return kept;
};
var keepAtomicSpans = (source, replacement, changes, kept, spans) => {
  if (spans.length === 0) {
    return [...changes];
  }
  const keptAt = keptPositions(source, kept);
  const cut = [];
  let shift = 0;
  for (const change of changes) {
    const replacementStart = change.start + shift;
    shift += change.text.length - (change.end - change.start);
    let sourceCursor = change.start;
    let textCursor = 0;
    for (const { offset, length } of spans) {
      if (offset < sourceCursor || offset + length > change.end || length === 0) {
        continue;
      }
      const lands = keptAt.get(offset);
      const wholeAndInOrder = lands !== undefined && Array.from({ length }, (_, index) => keptAt.get(offset + index)).every((position, index) => position === lands + index);
      const local = lands === undefined ? -1 : lands - replacementStart;
      if (!wholeAndInOrder || local < textCursor || change.text.slice(local, local + length) !== source.slice(offset, offset + length)) {
        continue;
      }
      cut.push({
        start: sourceCursor,
        end: offset,
        text: change.text.slice(textCursor, local)
      });
      sourceCursor = offset + length;
      textCursor = local + length;
    }
    cut.push({
      start: sourceCursor,
      end: change.end,
      text: change.text.slice(textCursor)
    });
  }
  const pieces = cut.filter(({ start, end, text }) => (start < end || text.length > 0) && source.slice(start, end) !== text);
  return applyTextChanges(source, pieces) === replacement ? pieces : [...changes];
};
var applyTextChanges = (source, changes) => {
  let result = "";
  let cursor = 0;
  for (const change of changes) {
    result += source.slice(cursor, change.start) + change.text;
    cursor = change.end;
  }
  return result + source.slice(cursor);
};
var BACKGROUND_MARK_NAMES = new Set([
  "highlight",
  "runShading"
]);
var touchedBackgroundStretches = (changes, { length, hasBackground }) => {
  const touched = new Set;
  for (const { start, end } of changes) {
    const from = start === end ? Math.max(start - 1, 0) : start;
    const to = start === end ? Math.min(end + 1, length) : end;
    for (let index = from;index < to; index++) {
      if (touched.has(index) || !hasBackground(index)) {
        continue;
      }
      touched.add(index);
      for (let left = index - 1;left >= 0 && hasBackground(left); left--) {
        touched.add(left);
      }
      for (let right = index + 1;right < length && hasBackground(right); right++) {
        touched.add(right);
      }
    }
  }
  return touched;
};
var planReplacementChanges = ({
  source,
  replacement,
  noteReferences,
  editsReferences,
  fields,
  planChanges,
  keepFieldsOf
}) => {
  const atomicSpans = editsReferences ? [...fields, ...noteReferences].toSorted((left, right) => left.offset - right.offset) : fields;
  const planPieces = (plan) => editsReferences ? [...plan(source, replacement)] : planChangesAroundNoteReferences(source, replacement, noteReferences, plan);
  const pieceChanges = planPieces(planChanges);
  if (pieceChanges === null) {
    return null;
  }
  const widened = widenChangesToAtomicSpans(source, pieceChanges, atomicSpans);
  const keptPieces = keepFieldsOf === undefined ? null : planPieces(keepFieldsOf);
  const changes = keptPieces === null ? widened : keepAtomicSpans(source, replacement, widened, widenChangesToAtomicSpans(source, keptPieces, atomicSpans), atomicSpans);
  return applyTextChanges(source, changes) === replacement ? changes : null;
};
var SEPARATOR = /([\t\r\n])/u;
var cutAroundRepeatedSeparators = (source, changes) => {
  const cut = [];
  for (const change of changes) {
    if (!SEPARATOR.test(change.text)) {
      cut.push(change);
      continue;
    }
    const sourceParts = source.slice(change.start, change.end).split(SEPARATOR);
    const textParts = change.text.split(SEPARATOR);
    if (sourceParts.length !== textParts.length || sourceParts.some((part, index) => index % 2 === 1 && part !== textParts[index])) {
      cut.push(change);
      continue;
    }
    let position = change.start;
    for (const [index, part] of sourceParts.entries()) {
      const text = textParts[index] ?? "";
      if (index % 2 === 0 && part !== text) {
        cut.push({ start: position, end: position + part.length, text });
      }
      position += part.length;
    }
  }
  return cut;
};
export {
  BACKGROUND_MARK_NAMES,
  MAX_TOKEN_EDITS,
  applyTextChanges,
  changesFromSegments,
  commonPrefixLength,
  commonSuffixLength,
  cutAroundRepeatedSeparators,
  keepAtomicSpans,
  planReplacementChanges,
  planTextChanges,
  shortestTokenDiff,
  touchedBackgroundStretches,
  widenChangesToAtomicSpans
};
